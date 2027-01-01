#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const dir = __dirname;
// In kanti-sdk the shared files are one folder up. In obsidian-kanti-tts they are here.
const alone = fs.existsSync(path.join(dir, "wasm/kanti.wasm"));
const repoRoot = alone ? dir : path.resolve(dir, "..");
const wasmBytes = fs.readFileSync(alone ? path.join(dir, "wasm/kanti.wasm") : require("../core/wasm/find.js"));
const fastBytes = fs.readFileSync(path.join(dir, "wasm/kanti-simd.wasm"));
const src = fs.readFileSync(path.join(dir, "src/main.js"), "utf8");
const bundled = src.replace("__KANTI_WASM_B64__", wasmBytes.toString("base64")).replace("__KANTI_FAST_B64__", fastBytes.toString("base64"));

fs.mkdirSync(path.join(dir, "dist"), { recursive: true });
fs.writeFileSync(path.join(dir, "dist/main.js"), bundled, "utf8");
for (const f of ["manifest.json", "versions.json", "styles.css"]) {
  fs.copyFileSync(path.join(dir, f), path.join(dir, "dist", f));
}
for (const legal of ["LICENSE", "NOTICE", "CMUDICT-LICENSE"]) {
  fs.copyFileSync(path.join(repoRoot, legal), path.join(dir, "dist", legal));
}
console.log(`Built obsidian/dist/main.js (${fs.statSync(path.join(dir, "dist/main.js")).size} bytes)`);
