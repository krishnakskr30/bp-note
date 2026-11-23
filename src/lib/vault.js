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
import {
  clearVaultMeta,
  getVaultMeta,
  getVaultThrottle,
  resealAllRecords,
  setVaultMeta,
  setVaultThrottle,
  unsealAllRecords,
  wipeUserData,
} from "./db.js";
import { clearSessionKey, getSessionKey, isUnlocked, setSessionKey } from "./session.js";

const MIN_LEN = 4;
const MAX_LEN = 64;
const MAGIC_FAILS_BEFORE_DELAY = 5;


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

async function waitIfThrottled() {
  const { lockedUntil } = await getVaultThrottle();
  const wait = lockedUntil - Date.now();
  if (wait > 0) {
    const err = new Error("Too many attempts");
    err.code = "wait";
    err.waitMs = wait;
    throw err;
  }
}

async function registerFailure() {
  const { failCount: prev } = await getVaultThrottle();
  const failCount = prev + 1;
  let lockedUntil = 0;
  if (failCount >= MAGIC_FAILS_BEFORE_DELAY) {
    const steps = failCount - MAGIC_FAILS_BEFORE_DELAY;
    lockedUntil = Date.now() + Math.min(60_000, 2_000 * 2 ** steps);
  }
  await setVaultThrottle({ failCount, lockedUntil });
}

async function resetThrottle() {
  await setVaultThrottle({ failCount: 0, lockedUntil: 0 });
}

export async function setupVault(secret) {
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
  await setVaultMeta({ v: 1, salt: bytesToB64(salt), verifier, kdf: VAULT_KDF });
  setSessionKey(key);
  await resetThrottle();
  return true;
}

export async function unlockVault(secret) {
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
    await registerFailure();
    const err = new Error("Wrong passcode");
    err.code = "bad";
    throw err;
  }
  setSessionKey(key);
  await resetThrottle();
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
  await setVaultMeta({ v: 1, salt: bytesToB64(salt), verifier, kdf: VAULT_KDF });
  setSessionKey(newKey);
  return true;
}

export async function disableVault(secret) {
  await unlockVault(secret);
  const key = getSessionKey();
  await unsealAllRecords(key);
  await clearVaultMeta();
  clearSessionKey();
  await resetThrottle();
  return true;
}

export async function eraseVaultAndData() {
  lockVault();
  await wipeUserData();
}
