import { test, before } from "node:test";
import assert from "node:assert/strict";

import * as kv from "../src/lib/kv.js";
import * as db from "../src/lib/db.js";
import { deriveKey, encryptJson, decryptJson, randomBytes } from "../src/lib/crypto.js";
import { setupVault, unlockVault, lockVault, hasVault, changePasscode, disableVault } from "../src/lib/vault.js";
import { isUnlocked } from "../src/lib/session.js";

before(() => kv.__setBackend(kv.memoryBackend()));

test("AES-GCM/PBKDF2 round trip works for both key kinds", async () => {
  const salt = randomBytes(16);
  const subtleKey = await deriveKey("secret-1234", salt, 1000);
  assert.equal(subtleKey.kind, "subtle");
  const blob = await encryptJson(subtleKey, { hello: "world" });
  assert.deepEqual(await decryptJson(subtleKey, blob), { hello: "world" });

  // Force the pure-JS path (what iOS/Android use) and check cross-compatibility.
  const saved = globalThis.crypto.subtle;
  Object.defineProperty(globalThis.crypto, "subtle", { value: undefined, configurable: true });
  try {
    const rawKey = await deriveKey("secret-1234", salt, 1000);
    assert.equal(rawKey.kind, "raw");
    assert.deepEqual(await decryptJson(rawKey, blob), { hello: "world" }, "noble decrypts what WebCrypto encrypted");
    const blob2 = await encryptJson(rawKey, { n: 1 });
    Object.defineProperty(globalThis.crypto, "subtle", { value: saved, configurable: true });
    assert.deepEqual(await decryptJson(subtleKey, blob2), { n: 1 }, "WebCrypto decrypts what noble encrypted");
  } finally {
    Object.defineProperty(globalThis.crypto, "subtle", { value: saved, configurable: true });
  }
});

test("profiles, readings, reminders and preferences persist through the KV store", async () => {
  await db.openAndMigrate();
  const { activeProfileId, profiles } = await db.ensureDefaultProfile();
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].name, "Me");

  const r = await db.addReading(activeProfileId, { taken: "2026-01-01T08:00:00.000Z", metrics: { bp: { systolic: 120, diastolic: 80 } }, tags: ["a"] });
  assert.equal((await db.listReadings(activeProfileId)).length, 1);
  await db.addReadingsBulk(activeProfileId, [{ taken: "2026-01-02T08:00:00.000Z", metrics: { pulse: 60 } }]);
  assert.equal((await db.listReadings(activeProfileId)).length, 2);
  await db.removeReading(r.id, activeProfileId);
  assert.equal((await db.listReadings(activeProfileId)).length, 1);

  const rem = await db.addReminder(activeProfileId, { time: "08:00", label: "Morning" });
  assert.equal((await db.toggleReminder(rem.id, activeProfileId)).enabled, false);
  await db.setWeightUnit(activeProfileId, "lb");
  assert.equal((await db.getPreferences(activeProfileId)).weightUnit, "lb");

  const p2 = await db.addProfile("Mom");
  await db.updateProfile(p2.id, { gender: "female", birthDate: "1960-01-01" });
  assert.equal((await db.listProfiles()).find((p) => p.id === p2.id).gender, "female");
  await db.deleteProfile(p2.id);
  assert.equal((await db.listProfiles()).length, 1);
});

test("vault seals existing records, re-keys, and unseals", async () => {
  const { activeProfileId } = await db.ensureDefaultProfile();
  await setupVault("pass1234");
  await db.sealLegacyRecords();
  assert.equal(await hasVault(), true);
  // raw rows are sealed
  const raw = await kv.getJson(`readings:${activeProfileId}`);
  assert.ok(raw[0].enc && raw[0].enc.data, "reading row is encrypted at rest");
  assert.equal(raw[0].metrics, undefined);

  lockVault();
  assert.equal(isUnlocked(), false);
  await assert.rejects(() => unlockVault("wrong"), (e) => e.code === "bad");
  await unlockVault("pass1234");
  const readings = await db.listReadings(activeProfileId);
  assert.equal(readings[0].metrics.pulse, 60);

  await changePasscode("pass1234", "newpass99");
  lockVault();
  await unlockVault("newpass99");
  assert.equal((await db.listReadings(activeProfileId))[0].metrics.pulse, 60);

  await disableVault("newpass99");
  assert.equal(await hasVault(), false);
  const plain = await kv.getJson(`readings:${activeProfileId}`);
  assert.equal(plain[0].metrics.pulse, 60, "records are plaintext again");
});

test("importRawRows restores rows copied from the old IndexedDB layout", async () => {
  kv.__setBackend(kv.memoryBackend());
  await db.importRawRows({
    profiles: [{ id: "old1", name: "Legacy", color: "#4f6bff" }],
    readings: [{ id: "r1", profileId: "old1", taken: "2025-05-05T05:05:00.000Z", metrics: { bp: { systolic: 111, diastolic: 71 } }, tags: [] }],
    reminders: [{ id: "m1", profileId: "old1", time: "07:00", label: "", enabled: true }],
    preferences: [{ profileId: "old1", weightUnit: "lb" }],
    meta: [{ key: "activeProfileId", value: "old1" }],
  });
  const { activeProfileId } = await db.ensureDefaultProfile();
  assert.equal(activeProfileId, "old1");
  assert.equal((await db.listReadings("old1"))[0].metrics.bp.systolic, 111);
  assert.equal((await db.listReminders("old1"))[0].time, "07:00");
  assert.equal((await db.getPreferences("old1")).weightUnit, "lb");
});

test("failed-unlock delay is persisted in storage, not just memory", async () => {
  kv.__setBackend(kv.memoryBackend());
  await setupVault("pass1234");
  lockVault();
  for (let i = 0; i < 5; i++) await assert.rejects(() => unlockVault("nope"), (e) => e.code === "bad");
  const stored = await db.getVaultThrottle();
  assert.equal(stored.failCount, 5);
  assert.ok(stored.lockedUntil > Date.now());
  await assert.rejects(() => unlockVault("pass1234"), (e) => e.code === "wait");
  await db.setVaultThrottle({ failCount: 0, lockedUntil: 0 });
  await unlockVault("pass1234");
  assert.deepEqual(await db.getVaultThrottle(), { failCount: 0, lockedUntil: 0 });
});
