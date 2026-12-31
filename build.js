#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const dir = __dirname;
const repoRoot = dir;
const wasmBytes = fs.readFileSync(path.join(dir, "wasm/kanti.wasm"));
const src = fs.readFileSync(path.join(dir, "src/main.js"), "utf8");
const bundled = src.replace("__KANTI_WASM_B64__", wasmBytes.toString("base64"));

fs.mkdirSync(path.join(dir, "dist"), { recursive: true });
fs.writeFileSync(path.join(dir, "dist/main.js"), bundled, "utf8");
for (const f of ["manifest.json", "versions.json", "styles.css"]) {
  fs.copyFileSync(path.join(dir, f), path.join(dir, "dist", f));
}
for (const legal of ["LICENSE", "NOTICE", "CMUDICT-LICENSE"]) {
  fs.copyFileSync(path.join(repoRoot, legal), path.join(dir, "dist", legal));
}
console.log(`Built obsidian/dist/main.js (${fs.statSync(path.join(dir, "dist/main.js")).size} bytes)`);
