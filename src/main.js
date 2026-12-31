"use strict";
/**
 * Kanti Tiny Community Plugin for Obsidian (Desktop + Mobile, isDesktopOnly: false).
 * Bundles kanti.wasm inline so no external binary or API key is required.
 */
const SAMPLE_RATE = 24000;
const DEFAULT_SEED = 0x5EED1234;

class KantiEmptyTextError extends Error {
  constructor(msg = "Text to speak must not be empty.") {
    super(msg);
    this.name = "KantiEmptyTextError";
  }
}

function stripMarkdownForSpeech(md) {
  return String(md || "")
    .replace(/^---[\s\S]*?---\n?/, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[\[[^\]]+\]\]/g, " ")
    .replace(/\[\[([^|\]]+\|)?([^\]]+)\]\]/g, "$2")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_`>~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function encodeWav(pcm, sampleRate = SAMPLE_RATE) {
  const dataBytes = pcm.length * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(buf);
  const put = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  put(0, "RIFF");
  v.setUint32(4, 36 + dataBytes, true);
  put(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  put(36, "data");
  v.setUint32(40, dataBytes, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, pcm[i], true);
  return new Uint8Array(buf);
}

function decodeBase64(b64) {
  if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(b64, "base64"));
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

class KantiObsidianEngine {
  constructor(instance) {
    this.sampleRate = SAMPLE_RATE;
    this.defaultSeed = DEFAULT_SEED;
    this._exp = instance.exports;
    this._mem = this._exp.memory;
    this._textPtr = this._exp.kanti_text_buf();
    this._textCap = this._exp.kanti_text_cap();
    this._onChunk = null;
    this._queue = Promise.resolve();
    this._exp.kanti_init();
  }

  static async create(wasmBytes) {
    let ref = null;
    const { instance } = await WebAssembly.instantiate(wasmBytes, {
      env: {
        on_pcm(ptr, n) {
          if (!ref || !ref._onChunk) return 0;
          const view = new Int16Array(ref._mem.buffer, ptr, n);
          const copy = new Int16Array(n);
          copy.set(view);
          return ref._onChunk(copy) === false ? 1 : 0;
        },
      },
    });
    ref = new KantiObsidianEngine(instance);
    return ref;
  }

  _enqueue(fn) {
    const p = this._queue.then(fn, fn);
    this._queue = p.then(() => {}, () => {});
    return p;
  }

  say(text, seed = DEFAULT_SEED) {
    if (typeof text !== "string" || !text.trim()) {
      return Promise.reject(new KantiEmptyTextError());
    }
    return this._enqueue(() => {
      const enc = new TextEncoder();
      const pieces = [];
      let total = 0;
      const full = enc.encode(text);
      const parts = [];
      if (full.length <= this._textCap) {
        parts.push(full);
      } else {
        let start = 0;
        while (start < text.length) {
          let end = Math.min(text.length, start + Math.floor(this._textCap / 2));
          while (end < text.length && enc.encode(text.slice(start, end)).length < this._textCap - 4096) {
            end = Math.min(text.length, end + 1024);
          }
          if (end < text.length) {
            const sp = text.lastIndexOf(" ", end);
            if (sp > start) end = sp + 1;
          }
          const b = enc.encode(text.slice(start, end));
          if (b.length) parts.push(b);
          start = end;
        }
      }
      this._onChunk = (pcm) => { pieces.push(pcm); total += pcm.length; return true; };
      try {
        for (const bytes of parts) {
          new Uint8Array(this._mem.buffer, this._textPtr, bytes.length).set(bytes);
          const rc = this._exp.kanti_say(bytes.length, seed >>> 0);
          if (rc === -2) throw new KantiEmptyTextError();
          if (rc < 0) throw new Error(`Kanti synthesis failed (${rc})`);
        }
      } finally {
        this._onChunk = null;
      }
      const out = new Int16Array(total);
      let off = 0;
      for (const p of pieces) { out.set(p, off); off += p.length; }
      return out;
    });
  }

  async sayWav(text, seed = DEFAULT_SEED) {
    return encodeWav(await this.say(text, seed), SAMPLE_RATE);
  }
}

const EMBEDDED_WASM_BASE64 = "__KANTI_WASM_B64__";

let obsidianApi = null;
try { obsidianApi = require("obsidian"); } catch (_) {}

const BasePlugin = obsidianApi ? obsidianApi.Plugin : class {};

class KantiObsidianPlugin extends BasePlugin {
  async onload() {
    this._enginePromise = null;
    this._audioCtx = null;
    this._source = null;
    this._speakEpoch = 0;
    this._statusEl = this.addStatusBarItem ? this.addStatusBarItem() : null;
    if (this._statusEl) {
      this._statusEl.addClass("kanti-status-bar");
      this._statusEl.setText("Kanti");
      this._statusEl.addEventListener("click", () => this.stop());
    }

    if (!this.addCommand) return;
    this.addCommand({
      id: "read-selection",
      name: "Read selection aloud",
      editorCallback: (editor) => {
        const text = editor.getSelection() || editor.getLine(editor.getCursor().line);
        this.speak(stripMarkdownForSpeech(text));
      },
    });
    this.addCommand({
      id: "read-note",
      name: "Read current note aloud",
      editorCallback: (editor) => {
        this.speak(stripMarkdownForSpeech(editor.getValue()));
      },
    });
    this.addCommand({
      id: "export-wav",
      name: "Export selection or note to WAV in vault",
      editorCallback: async (editor, view) => {
        const raw = editor.getSelection() || editor.getValue();
        const text = stripMarkdownForSpeech(raw);
        if (!text) return;
        const wav = await (await this.getEngine()).sayWav(text);
        const base = view.file ? view.file.basename : "Note";
        const outName = await this.app.fileManager.getAvailablePathForAttachment(`${base} audio.wav`, view.file ? view.file.path : undefined);
        await this.app.vault.createBinary(outName, wav.buffer);
        if (obsidianApi && obsidianApi.Notice) new obsidianApi.Notice(`Saved ${outName}`);
      },
    });
    this.addCommand({
      id: "stop",
      name: "Stop speaking",
      callback: () => this.stop(),
    });
  }

  getEngine() {
    if (!this._enginePromise) {
      this._enginePromise = KantiObsidianEngine.create(decodeBase64(EMBEDDED_WASM_BASE64));
    }
    return this._enginePromise;
  }

  async speak(text) {
    if (!text || !text.trim()) return;
    this.stop();
    const myEpoch = ++this._speakEpoch;
    if (this._statusEl) this._statusEl.setText("Kanti: Speaking");
    const pcm = await (await this.getEngine()).say(text);
    if (myEpoch !== this._speakEpoch) return;
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!this._audioCtx) this._audioCtx = new AudioCtx();
    if (this._audioCtx.state === "suspended") await this._audioCtx.resume();
    if (myEpoch !== this._speakEpoch) return;
    const buf = this._audioCtx.createBuffer(1, pcm.length, SAMPLE_RATE);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
    const src = this._audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(this._audioCtx.destination);
    this._source = src;
    src.onended = () => {
      if (this._source === src) this._source = null;
      if (myEpoch === this._speakEpoch && this._statusEl) this._statusEl.setText("Kanti");
    };
    src.start();
  }

  stop() {
    this._speakEpoch = (this._speakEpoch || 0) + 1;
    if (this._source) {
      try { this._source.stop(); } catch (_) {}
      this._source = null;
    }
    if (this._statusEl) this._statusEl.setText("Kanti");
  }

  onunload() {
    this.stop();
    if (this._audioCtx) this._audioCtx.close();
    this._audioCtx = null;
  }
}

module.exports = KantiObsidianPlugin;
module.exports.KantiObsidianEngine = KantiObsidianEngine;
module.exports.KantiEmptyTextError = KantiEmptyTextError;
module.exports.stripMarkdownForSpeech = stripMarkdownForSpeech;
module.exports.decodeBase64 = decodeBase64;
module.exports.EMBEDDED_WASM_BASE64 = EMBEDDED_WASM_BASE64;
