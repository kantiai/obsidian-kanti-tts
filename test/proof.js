"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { KantiObsidianEngine, KantiEmptyTextError, stripMarkdownForSpeech, pieces, decodeBase64, EMBEDDED_WASM_BASE64, EMBEDDED_FAST_BASE64 } = require("../dist/main");

function fnv1a(pcm) {
  let sum = 2166136261 >>> 0;
  for (let i = 0; i < pcm.length; i++) {
    const v = pcm[i] & 0xffff;
    sum = Math.imul(sum ^ (v & 255), 16777619) >>> 0;
    sum = Math.imul(sum ^ (v >> 8), 16777619) >>> 0;
  }
  return sum;
}

async function main() {
  assert.equal(stripMarkdownForSpeech("---\ntitle: X\n---\n# Heading\nSee [[Page|this link]]."), "Heading\nSee this link.");
  assert.deepEqual(pieces(stripMarkdownForSpeech("# Tea\n\n- [ ] Boil water. Wait 4 minutes.\n- *Pour*\n\n***\n")), ["Tea", "Boil water.", "Wait 4 minutes.", "Pour"]);
  const engine = await KantiObsidianEngine.create(decodeBase64(EMBEDDED_WASM_BASE64));
  await assert.rejects(() => engine.say("  "), KantiEmptyTextError);

  const repoRoot = path.resolve(__dirname, fs.existsSync(path.join(__dirname, "sentences.txt")) ? ".." : "../..");
  const sentences = fs.readFileSync(path.join(repoRoot, "test/sentences.txt"), "utf8").trim().split(/\r?\n/);
  const expected = fs.readFileSync(path.join(repoRoot, "test/expected.txt"), "utf8").trim().split(/\r?\n/);
  for (const voice of [engine, await KantiObsidianEngine.create(decodeBase64(EMBEDDED_FAST_BASE64))]) for (let i = 0; i < sentences.length; i++) {
    const pcm = await voice.say(sentences[i]);
    const got = `${i + 1} ${pcm.length} ${fnv1a(pcm)}`;
    assert.equal(got, expected[i], `Sentence ${i + 1} mismatch: ${got} != ${expected[i]}`);
  }
  const Plugin = require("../dist/main");
  const plugin = new Plugin();
  const commands = {}, saved = {};
  let started = 0, closed = 0;
  plugin.addCommand = (c) => { commands[c.id] = c; };
  plugin.app = {
    fileManager: { getAvailablePathForAttachment: async (name) => `Files/${name}` },
    vault: { createBinary: async (name, data) => { assert.ok(!saved[name]); saved[name] = Buffer.from(data); } },
  };
  globalThis.AudioContext = class {
    constructor() { this.state = "running"; this.currentTime = 0; }
    createBuffer(_, n, rate) { assert.equal(rate, 24000); return { getChannelData: () => new Float32Array(n) }; }
    createBufferSource() { return { connect() {}, start() { started++; setTimeout(() => this.onended && this.onended()); }, stop() {} }; }
    close() { closed++; }
  };
  await plugin.onload();
  const editor = { getSelection: () => "", getValue: () => "# Hello\nThis is a **note**.", getLine: () => "One line.", getCursor: () => ({ line: 0 }) };
  await commands["export-wav"].editorCallback(editor, { file: { basename: "My note", path: "My note.md" } });
  assert.equal(saved["Files/My note audio.wav"].toString("latin1", 0, 4), "RIFF");
  await plugin.speak("Read this note.");
  assert.equal(started, 1);
  plugin.onunload();
  assert.equal(closed, 1);
  console.log("PASS obsidian: commands, saved WAV, playback and unload against a stand-in for the app");
  console.log("PASS obsidian: 50 of 50 sentences match with both voices, sample for sample");
}
main().catch((err) => { console.error(err); process.exit(1); });
