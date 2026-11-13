/** In-memory AES key handle. Never written to disk. */

let sessionKey = null;

export function setSessionKey(key) {
  sessionKey = key || null;
}

export function clearSessionKey() {
  sessionKey = null;
}

export function isUnlocked() {
  return !!sessionKey;
}

export function peekSessionKey() {
  return sessionKey;
}

export function getSessionKey() {
  if (!sessionKey) {
    const err = new Error("Vault is locked");
    err.code = "locked";
    throw err;
  }
  return sessionKey;
}
