"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { KantiObsidianEngine, stripMarkdownForSpeech, decodeBase64, EMBEDDED_WASM_BASE64 } = require("../dist/main");

async function main() {
  const engine = await KantiObsidianEngine.create(decodeBase64(EMBEDDED_WASM_BASE64));
  const clean = stripMarkdownForSpeech("# Daily Note\nRead [[Project Plan|the project plan]] aloud.");
  const wav = await engine.sayWav(clean);
  const out = path.join(__dirname, "obsidian-note.wav");
  fs.writeFileSync(out, wav);
  console.log(`Spoke: "${clean}" -> ${out} (${wav.length} bytes)`);
}
main();
