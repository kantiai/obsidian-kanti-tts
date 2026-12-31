# Hear your notes

Kanti Tiny TTS reads your notes aloud in a small English voice that speaks offline. The first words come at once, also for a long note.

**[Hear it](https://kantiai.com/?utm_source=obsidian&utm_medium=listing)**: type a sentence and listen in your browser.

The voice is inside the plugin, 254 KB with its engine. It needs no account and no API key, and your notes never leave your device. It makes no network requests.

![A note on the left and the line being spoken on the right](preview.png)

## Quick start

1. Install **Kanti Tiny TTS** and turn it on.
2. Open a note and run **Kanti Tiny TTS: Read current note aloud** from the command palette.
3. Run **Stop speaking**, or click **Kanti** in the status bar, to stop.

## Commands

| Command | What it does |
|---|---|
| Read selection aloud | Reads the selected text, or the line under the cursor |
| Read current note aloud | Reads the whole note |
| Export selection or note to WAV in vault | Saves a 24 kHz WAV file in your attachment folder |
| Stop speaking | Stops at once |

Markdown marks, code blocks, front matter and link addresses are left out, so you hear only the words. You can set your own hotkeys in **Settings > Hotkeys**.

Good for proofreading, listening while you do something else, and accessibility. English only.

## Install before it is in the community list

Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/kantiai/obsidian-kanti-tts/releases/latest) into `YOUR-VAULT/.obsidian/plugins/kanti-tts/`. Then turn the plugin on in **Settings > Community plugins**. The BRAT plugin can also install it from `kantiai/obsidian-kanti-tts`.

## How it is tested

Every change runs in the real Obsidian: a vault is opened, the commands are chosen in the command palette, and the sound card is recorded. [test/in_obsidian.py](test/in_obsidian.py)

## Build

```sh
node build.js
node test/proof.js
```

The voice file `wasm/kanti.wasm` is built from the C99 source in [kanti-sdk](https://github.com/kantiai/kanti-sdk).

## A voice of your own

Want your own voice in this size? See [kantiai.com/for-products](https://kantiai.com/for-products/).

## Licence

[Apache-2.0](LICENSE), code and voice. Keep [NOTICE](NOTICE) and [CMUDICT-LICENSE](CMUDICT-LICENSE) with copies.
