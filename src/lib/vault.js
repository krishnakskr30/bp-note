import {
  VAULT_KDF,
  VAULT_MAGIC,
  b64ToBytes,
  bytesToB64,
  decryptJson,
  deriveKey,
  encryptJson,
  randomBytes,
} from "./crypto.js";
import { getVaultMeta, resealAllRecords, setVaultMeta, unsealAllRecords, clearVaultMeta, wipeUserData } from "./db.js";
import { clearSessionKey, getSessionKey, isUnlocked, setSessionKey } from "./session.js";

const MIN_LEN = 4;
const MAX_LEN = 64;
const MAGIC_FAILS_BEFORE_DELAY = 5;

let failCount = 0;
let lockedUntil = 0;

export { isUnlocked };

export function validatePasscode(secret) {
  const value = String(secret || "");
  if (value.length < MIN_LEN) return "short";
  if (value.length > MAX_LEN) return "long";
  return null;
}

export async function hasVault() {
  const meta = await getVaultMeta();
  return !!(meta && meta.salt && meta.verifier);
}

function assertCrypto() {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    const err = new Error("Secure encryption needs HTTPS or localhost.");
    err.code = "no-crypto";
    throw err;
  }
}

async function waitIfThrottled() {
  const wait = lockedUntil - Date.now();
  if (wait > 0) {
    const err = new Error("Too many attempts");
    err.code = "wait";
    err.waitMs = wait;
    throw err;
  }
}

function registerFailure() {
  failCount += 1;
  if (failCount >= MAGIC_FAILS_BEFORE_DELAY) {
    const steps = failCount - MAGIC_FAILS_BEFORE_DELAY;
    lockedUntil = Date.now() + Math.min(60_000, 2_000 * 2 ** steps);
  }
}

export async function setupVault(secret) {
  assertCrypto();
  const problem = validatePasscode(secret);
  if (problem) {
    const err = new Error("Invalid passcode");
    err.code = problem;
    throw err;
  }
  if (await hasVault()) {
    const err = new Error("Vault already exists");
    err.code = "exists";
    throw err;
  }
  const salt = randomBytes(16);
  const key = await deriveKey(secret, salt, VAULT_KDF.iterations);
  const verifier = await encryptJson(key, { magic: VAULT_MAGIC });
  await setVaultMeta({
    v: 1,
    salt: bytesToB64(salt),
    verifier,
    kdf: VAULT_KDF,
  });
  setSessionKey(key);
  failCount = 0;
  lockedUntil = 0;
  return true;
}

export async function unlockVault(secret) {
  assertCrypto();
  await waitIfThrottled();
  const meta = await getVaultMeta();
  if (!meta?.salt || !meta?.verifier) {
    const err = new Error("No vault");
    err.code = "missing";
    throw err;
  }
  const salt = b64ToBytes(meta.salt);
  const iterations = meta.kdf?.iterations || VAULT_KDF.iterations;
  const key = await deriveKey(secret, salt, iterations);
  try {
    const payload = await decryptJson(key, meta.verifier);
    if (payload?.magic !== VAULT_MAGIC) throw new Error("bad magic");
  } catch (e) {
    if (e.code) throw e;
    registerFailure();
    const err = new Error("Wrong passcode");
    err.code = "bad";
    throw err;
  }
  setSessionKey(key);
  failCount = 0;
  lockedUntil = 0;
  return true;
}

export function lockVault() {
  clearSessionKey();
}

export async function changePasscode(currentSecret, nextSecret) {
  await unlockVault(currentSecret);
  const problem = validatePasscode(nextSecret);
  if (problem) {
    const err = new Error("Invalid passcode");
    err.code = problem;
    throw err;
  }
  const oldKey = getSessionKey();
  const salt = randomBytes(16);
  const newKey = await deriveKey(nextSecret, salt, VAULT_KDF.iterations);
  await resealAllRecords(oldKey, newKey);
  const verifier = await encryptJson(newKey, { magic: VAULT_MAGIC });
  await setVaultMeta({
    v: 1,
    salt: bytesToB64(salt),
    verifier,
    kdf: VAULT_KDF,
  });
  setSessionKey(newKey);
  return true;
}

export async function disableVault(secret) {
  await unlockVault(secret);
  const key = getSessionKey();
  await unsealAllRecords(key);
  await clearVaultMeta();
  clearSessionKey();
  failCount = 0;
  lockedUntil = 0;
  return true;
}

export async function eraseVaultAndData() {
  lockVault();
  await wipeUserData();
}
