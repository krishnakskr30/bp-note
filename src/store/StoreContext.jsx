import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import * as db from "../lib/db.js";
import { wipeLocalFiles } from "../lib/fileio";
import { isUnlocked } from "../lib/session.js";
import {
  changePasscode,
  disableVault,
  eraseVaultAndData,
  hasVault,
  lockVault,
  setupVault,
  unlockVault,
} from "../lib/vault.js";

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const store = useStoreInternal();
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

function useStoreInternal() {
  const [gate, setGate] = useState("loading"); // loading | locked | ready
  const [encryptionOn, setEncryptionOn] = useState(false);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState("");
  const [profiles, setProfiles] = useState([]);
  const [activeProfileId, setActiveProfileIdState] = useState(null);
  const [readings, setReadings] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [preferences, setPreferences] = useState({ weightUnit: "kg" });
  const activeRef = useRef(null);

  const loadReady = useCallback(async () => {
    if (isUnlocked()) await db.sealLegacyRecords();
    const { activeProfileId: activeId } = await db.ensureDefaultProfile();
    const [ps, rs, rems, prefs] = await Promise.all([
      db.listProfiles(),
      db.listReadings(activeId),
      db.listReminders(activeId),
      db.getPreferences(activeId),
    ]);
    setProfiles(ps);
    setActiveProfileIdState(activeId);
    activeRef.current = activeId;
    setReadings(rs);
    setReminders(rems);
    setPreferences({ weightUnit: prefs.weightUnit || "kg" });
    setVaultError("");
    setGate("ready");
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await db.openAndMigrate();
        if (cancelled) return;
        if (await hasVault()) {
          setEncryptionOn(true);
          setGate("locked");
          return;
        }
        setEncryptionOn(false);
        await loadReady();
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error("Failed to initialize storage:", e);
        if (!cancelled) {
          setEncryptionOn(false);
          setGate("ready");
        }
      }
    })();
    return () => { cancelled = true; };
  }, [loadReady]);

  const withBusy = useCallback(async (fn) => {
    setVaultBusy(true);
    setVaultError("");
    try {
      return await fn();
    } catch (e) {
      setVaultError(e.code || "bad");
      throw e;
    } finally {
      setVaultBusy(false);
    }
  }, []);

  const enableEncryption = useCallback((secret) => withBusy(async () => {
    await setupVault(secret);
    await db.sealLegacyRecords();
    setEncryptionOn(true);
  }), [withBusy]);

  const unlock = useCallback((secret) => withBusy(async () => {
    await unlockVault(secret);
    setEncryptionOn(true);
    await loadReady();
  }), [withBusy, loadReady]);

  const lock = useCallback(() => {
    if (!encryptionOn) return;
    lockVault();
    setProfiles([]);
    setReadings([]);
    setReminders([]);
    setActiveProfileIdState(null);
    activeRef.current = null;
    setGate("locked");
  }, [encryptionOn]);

  const changeVaultPasscode = useCallback((cur, next) => withBusy(() => changePasscode(cur, next)), [withBusy]);

  const disableEncryption = useCallback((secret) => withBusy(async () => {
    await disableVault(secret);
    setEncryptionOn(false);
  }), [withBusy]);

  const eraseAll = useCallback(async () => {
    setVaultBusy(true);
    try {
      await eraseVaultAndData();
      wipeLocalFiles();
      setEncryptionOn(false);
      await loadReady();
    } finally {
      setVaultBusy(false);
    }
  }, [loadReady]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || profiles[0] || null,
    [profiles, activeProfileId]
  );

  const loadProfileSlice = useCallback(async (id) => {
    const [rs, rems, prefs] = await Promise.all([
      db.listReadings(id),
      db.listReminders(id),
      db.getPreferences(id),
    ]);
    setReadings(rs);
    setReminders(rems);
    setPreferences({ weightUnit: prefs.weightUnit || "kg" });
  }, []);

  const setActiveProfile = useCallback(async (id) => {
    if (!profiles.find((p) => p.id === id)) return;
    setActiveProfileIdState(id);
    activeRef.current = id;
    await db.setActiveProfileId(id);
    await loadProfileSlice(id);
  }, [profiles, loadProfileSlice]);

  const addProfile = useCallback(async (name) => {
    const p = await db.addProfile(name);
    setProfiles((prev) => [...prev, p]);
    setActiveProfileIdState(p.id);
    activeRef.current = p.id;
    await db.setActiveProfileId(p.id);
    setReadings([]);
    setReminders([]);
    setPreferences({ weightUnit: "kg" });
  }, []);

  const updateProfile = useCallback(async (id, patch) => {
    const next = await db.updateProfile(id, patch);
    if (!next) return;
    setProfiles((prev) => prev.map((p) => (p.id === id ? next : p)));
  }, []);

  const renameProfile = useCallback((id, name) => updateProfile(id, { name }), [updateProfile]);

  const deleteProfile = useCallback(async (id) => {
    if (profiles.length <= 1) return;
    await db.deleteProfile(id);
    const next = profiles.filter((p) => p.id !== id);
    setProfiles(next);
    if (activeProfileId === id) {
      const newActive = next[0].id;
      setActiveProfileIdState(newActive);
      activeRef.current = newActive;
      await db.setActiveProfileId(newActive);
      await loadProfileSlice(newActive);
    }
  }, [profiles, activeProfileId, loadProfileSlice]);

  const addReading = useCallback(async (r) => {
    const pid = activeRef.current;
    if (!pid) return;
    const row = await db.addReading(pid, r);
    setReadings((prev) => [...prev, row]);
  }, []);

  const removeReading = useCallback(async (id) => {
    await db.removeReading(id, activeRef.current);
    setReadings((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const clearReadings = useCallback(async () => {
    const pid = activeRef.current;
    if (!pid) return;
    await db.clearReadings(pid);
    setReadings([]);
  }, []);

  const importReadings = useCallback(async (items) => {
    const pid = activeRef.current;
    if (!pid) return;
    const rows = await db.addReadingsBulk(pid, items);
    setReadings((prev) => [...prev, ...rows]);
  }, []);

  const addReminder = useCallback(async (r) => {
    const pid = activeRef.current;
    if (!pid) return;
    const row = await db.addReminder(pid, r);
    setReminders((prev) => [...prev, row]);
  }, []);

  const toggleReminder = useCallback(async (id) => {
    const row = await db.toggleReminder(id, activeRef.current);
    if (!row) return;
    setReminders((prev) => prev.map((r) => (r.id === id ? row : r)));
  }, []);

  const removeReminder = useCallback(async (id) => {
    await db.removeReminder(id, activeRef.current);
    setReminders((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const setWeightUnit = useCallback(async (unit) => {
    const pid = activeRef.current;
    if (!pid) return;
    await db.setWeightUnit(pid, unit);
    setPreferences((prev) => ({ ...prev, weightUnit: unit }));
  }, []);

  return {
    loading: gate === "loading",
    gate,
    encryptionOn,
    vaultBusy,
    vaultError,
    enableEncryption,
    unlock,
    lock,
    changePasscode: changeVaultPasscode,
    disableEncryption,
    eraseAll,
    profiles,
    activeProfile,
    setActiveProfile,
    addProfile,
    renameProfile,
    updateProfile,
    deleteProfile,
    readings,
    reminders,
    preferences,
    setWeightUnit,
    addReading,
    removeReading,
    clearReadings,
    importReadings,
    addReminder,
    toggleReminder,
    removeReminder,
  };
}
