// Node test loader: resolves Metro-style extensionless imports ("./kv") to .js
// and stubs the Expo native modules that pure-logic tests do not need.
import { register } from "node:module";

register(new URL("./hooks.mjs", import.meta.url));
