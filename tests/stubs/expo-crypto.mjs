import { webcrypto } from "node:crypto";
export function getRandomValues(arr) {
  return webcrypto.getRandomValues(arr);
}
