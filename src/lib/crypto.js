// AES-256-GCM + PBKDF2-SHA256, byte-for-byte compatible with the previous
// WebCrypto implementation, so vaults created by the old web/Capacitor app
// still unlock.
//
// - Browsers: WebCrypto (fast, non-extractable keys).
// - iOS/Android (Hermes has no `crypto.subtle`): audited pure-JS `@noble/*`.

import { gcm } from "@noble/ciphers/aes.js";
import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { utf8ToBytes, bytesToUtf8 } from "@noble/ciphers/utils.js";
import * as ExpoCrypto from "expo-crypto";

const KDF_ITERATIONS = 210_000;

function subtle() {
  const c = globalThis.crypto;
  return c && c.subtle ? c.subtle : null;
}

export function bytesToB64(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]);
  return btoa(binary);
}

export function b64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function randomBytes(n) {
  const buf = new Uint8Array(n);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(buf);
  else ExpoCrypto.getRandomValues(buf);
  return buf;
}

/**
 * Derive an AES-GCM key. Returns an opaque handle:
 *   { kind: "subtle", key: CryptoKey } or { kind: "raw", bytes: Uint8Array }
 */
export async function deriveKey(secret, saltBytes, iterations = KDF_ITERATIONS) {
  const s = subtle();
  if (s) {
    const raw = await s.importKey("raw", utf8ToBytes(String(secret)), "PBKDF2", false, ["deriveKey"]);
    const key = await s.deriveKey(
      { name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" },
      raw,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
    return { kind: "subtle", key };
  }
  const bytes = await pbkdf2Async(sha256, utf8ToBytes(String(secret)), saltBytes, { c: iterations, dkLen: 32 });
  return { kind: "raw", bytes };
}

export async function encryptJson(key, value) {
  const iv = randomBytes(12);
  const plaintext = utf8ToBytes(JSON.stringify(value));
  let cipher;
  if (key.kind === "subtle") {
    cipher = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, key.key, plaintext));
  } else {
    cipher = gcm(key.bytes, iv).encrypt(plaintext);
  }
  return { v: 1, iv: bytesToB64(iv), data: bytesToB64(cipher) };
}

export async function decryptJson(key, blob) {
  if (!blob || typeof blob !== "object" || !blob.iv || !blob.data) {
    throw new Error("Invalid ciphertext");
  }
  const iv = b64ToBytes(blob.iv);
  const data = b64ToBytes(blob.data);
  let plain;
  if (key.kind === "subtle") {
    plain = new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv }, key.key, data));
  } else {
    plain = gcm(key.bytes, iv).decrypt(data);
  }
  return JSON.parse(bytesToUtf8(plain));
}

export const VAULT_KDF = {
  name: "PBKDF2",
  hash: "SHA-256",
  iterations: KDF_ITERATIONS,
};

export const VAULT_MAGIC = "bp-note-vault";
