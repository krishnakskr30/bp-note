const encoder = new TextEncoder();
const decoder = new TextDecoder();

const KDF_ITERATIONS = 210_000;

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
  crypto.getRandomValues(buf);
  return buf;
}

export async function deriveKey(secret, saltBytes, iterations = KDF_ITERATIONS) {
  const raw = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptJson(key, value) {
  const iv = randomBytes(12);
  const plaintext = encoder.encode(JSON.stringify(value));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  return {
    v: 1,
    iv: bytesToB64(iv),
    data: bytesToB64(new Uint8Array(cipher)),
  };
}

export async function decryptJson(key, blob) {
  if (!blob || typeof blob !== "object" || !blob.iv || !blob.data) {
    throw new Error("Invalid ciphertext");
  }
  const iv = b64ToBytes(blob.iv);
  const data = b64ToBytes(blob.data);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
  return JSON.parse(decoder.decode(plain));
}

export const VAULT_KDF = {
  name: "PBKDF2",
  hash: "SHA-256",
  iterations: KDF_ITERATIONS,
};

export const VAULT_MAGIC = "bp-note-vault";
