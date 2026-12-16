<div align="center">

<img src="./docs/byteloom-banner.svg" alt="ByteLoom v2.0 — 30-Node Local Visual File Pipeline Studio" width="100%" />

<br />
<br />

[![Live Demo](https://img.shields.io/badge/Launch_Live_Demo-C8401B?style=for-the-badge&logo=googlechrome&logoColor=white)](https://zotrixhexawi-sudo.github.io/byteloom/)
[![100% Local](https://img.shields.io/badge/100%25_Local-0_B_Uploaded-166534?style=for-the-badge)](#privacy-architecture)
[![30 Nodes](https://img.shields.io/badge/30_Local_Nodes-18191B?style=for-the-badge)](#node-library-30-client-side-nodes)
[![License: MIT](https://img.shields.io/badge/License-MIT-4B4D54?style=for-the-badge)](./LICENSE)

**Next-Gen CyberChef — Weave Images, PDFs, Audio WAV, QR Codes, Markdown, CSV/JSON, Unified Diff, PII Redaction, Magic-Byte Forensics & Self-Decrypting HTML Vaults into repeatable visual node graphs.**  
**Runs 100% offline inside your browser. Zero uploads. Zero servers. Zero limits.**

[Live Demo](https://zotrixhexawi-sudo.github.io/byteloom/) · [30-Node Library](#node-library-30-client-side-nodes) · [1-Click Recipes](#built-in-1-click-recipes) · [Self-Decrypting Vaults](#signature-feature-zero-server-self-decrypting-html-vaults) · [Privacy Proof](#privacy-architecture) · [Run Locally](#quick-start)

</div>

---

## Why ByteLoom v2.0?

Online file converters force you to upload private photos, contracts, voice recordings, and spreadsheets to ad-ridden servers — one repetitive manual step at a time. Automation platforms like `n8n` target cloud webhooks, while classic `CyberChef` focuses on text/crypto without multi-file visual pipelines.

**ByteLoom v2.0 brings studio-grade visual pipelines directly into your local browser memory:**

- **30 Real Client-Side Processing Nodes** across **8 domains** — Images, PDFs, Audio WAV, QR Codes, Markdown, CSV/JSON/Diff, Privacy/Forensics, and WebCrypto/Vaults.
- **Zero-Server Self-Decrypting HTML Vaults** — Encrypt any batch of files with `PBKDF2 (120k)` + `AES-256-GCM` into **one standalone offline `.html` file** anyone can unlock on any phone or computer with zero software installed.
- **Live Per-Node Telemetry & Interactive Previews** — Every node stamps live file counts, byte deltas (`433 KB → 87.7 KB · −80%`), and latency (`ms`), backed by a **Before/After Image Wipe Slider**, **56-Bar Audio Waveform + Player**, **Color-Coded Unified Diff Viewer**, and **1-Click Live HTML Launcher**.
- **Pro Workbench UX** — Spotlight **`Ctrl+K` Command Palette**, **Undo / Redo (`Ctrl+Z`)**, **Auto-Layout (`Tidy Graph`)**, **Local Saved Recipes (`localStorage`)**, and **Shareable `#recipe=...` URL Links** (passphrases & user files are strictly stripped!).
- **Native Bilingual UI (English LTR & Mirrored Arabic RTL)** — True layout mirroring, Right-to-Left graph handle orientation, isolated numeric/unit formatting, plus **Daylight Workbench** and **Graphite Dark** WCAG 2.2 AA themes.

---

## Screenshots

### Daylight Workbench, Live Byte Telemetry & Pro Controls (`Ctrl+K`, Undo/Redo, Auto-Layout)
![ByteLoom v2.0 Daylight Workbench](./docs/screenshots/byteloom-en-light.png)

### Interactive Before / After Image Wipe Comparison & Audio Waveform Player
<table>
  <tr>
    <td width="50%">
      <strong>Interactive Image Before / After Slider</strong><br />
      <img src="./docs/screenshots/byteloom-compare.png" alt="ByteLoom Before and After Image Comparison" width="100%" />
    </td>
    <td width="50%">
      <strong>Local WebAudio Normalizer &amp; Live Waveform</strong><br />
      <img src="./docs/screenshots/byteloom-audio-waveform.png" alt="ByteLoom Audio Waveform Normalizer" width="100%" />
    </td>
  </tr>
</table>

### Command Palette (`Ctrl+K`), Graphite Dark Mode & Mirrored Arabic (RTL)
<table>
  <tr>
    <td width="33.3%">
      <strong>Quick Command Palette (<code>Ctrl+K</code>)</strong><br />
      <img src="./docs/screenshots/byteloom-cmd.png" alt="ByteLoom Command Palette" width="100%" />
    </td>
    <td width="33.3%">
      <strong>Graphite Dark Console</strong><br />
      <img src="./docs/screenshots/byteloom-dark.png" alt="ByteLoom Graphite Dark Theme" width="100%" />
    </td>
    <td width="33.3%">
      <strong>Mirrored Arabic (RTL)</strong><br />
      <img src="./docs/screenshots/byteloom-ar-rtl.png" alt="ByteLoom Arabic RTL Mode" width="100%" />
    </td>
  </tr>
</table>

---

## Signature Feature: Zero-Server Self-Decrypting HTML Vaults

Need to share sensitive contracts, ID scans, `.env` keys, or private archives over Email, WhatsApp, or USB without asking the recipient to install GPG or VeraCrypt?

1. Wire your files into **`Self-Decrypting HTML Vault`** (or open the [1-Click Vault Preset](https://zotrixhexawi-sudo.github.io/byteloom/#preset=self-decrypt-vault)).
2. ByteLoom derives a 256-bit key locally (`PBKDF2-SHA256`, 120,000 iterations, random 16-byte salt & 12-byte IV), encrypts all files with **`AES-256-GCM`**, and emits **one standalone `sealed-vault.html` file** (~4 KB overhead, zero external scripts).
3. Send that single `.html` file anywhere. The recipient opens it in any browser — **completely offline** — enters the passphrase, and downloads the decrypted files directly from browser memory.

---

## Node Library (30 Client-Side Nodes)

| Category | Nodes | Capabilities |
|---|---|---|
| **Input (1)** | `Batch File Input` | Drag-and-drop multiple files, optional extension filter, or 1-click synthetic demo packs |
| **Images (6)** | `Resize Image`, `Convert & Strip EXIF`, `Aspect Crop & Pad`, `Contact Sheet Grid`, `Image Watermark`, `Tone & Rotate` | Max dimension fit, WebP/JPEG/PNG + automatic GPS/EXIF strip, `1:1`/`16:9`/`9:16`/`4:5` smart crop or matte pad, labeled multi-column contact sheet collages, corner/diagonal/tiled watermarks, grayscale/sepia/contrast/invert + 90° rotation |
| **PDF (6)** | `Merge PDFs`, `Extract PDF Pages`, `Split PDF into Pages`, `Strip PDF Metadata`, `Stamp PDF Watermark`, `Images to PDF` | Sequential PDF merge, `1-2, 5` range extract, burst every page into individual PDFs, wipe Author/Creator/Producer/Timestamps, diagonal stamp, A4 multi-page image binder |
| **CSV, JSON & Diff (5)** | `CSV to JSON`, `JSON to CSV`, `JSON Query & Sort`, `Deduplicate & Filter`, `Unified Diff Compare` | RFC-4180 CSV↔JSON, pretty/minify/recursive key sort, dot-path extraction (`*.email`), dedupe/filter rows, line-by-line LCS unified diff |
| **Privacy & Forensics (2)** | `PII & Secret Redactor`, `Magic-Byte Forensics` | Offline deterministic scrubbing for Emails, Phones, Cards, IPv4, JWTs & API keys (`sk_live_`, `ghp_`, `AKIA`, `AIza`); binary magic-byte detection, spoofed extension alerts, Shannon entropy & SHA-256 audit |
| **Crypto & Vaults (5)** | `Self-Decrypting HTML Vault`, `AES-256-GCM Cipher`, `SHA Checksum`, `Encode / Decode`, `Regex Replace` | Standalone offline HTML vaults, PBKDF2 + AES-256-GCM `.blenc` roundtrip, SHA-256/512 `CHECKSUMS.txt`, Base64/Hex/URL codecs, multi-flag regex transforms |
| **Audio, QR & Docs (3)** | `Audio Normalize & Trim`, `Batch QR Generator`, `Markdown to HTML Doc` | Local PCM WAV trim, `-1 dBFS` peak normalization, mono downmix, 16/22/44.1 kHz resample + live waveform; batch 512px PNG / vector SVG QR codes; styled print-ready standalone HTML docs |
| **Output (2)** | `Batch Rename`, `Export / ZIP Bundle` | Pattern renaming (`{name}_{index}_{date}.{ext}`, slug/lower), ZIP packaging or individual downloads |

---

## Built-in 1-Click Recipes

Every preset generates local synthetic demo files automatically so you can click **Run Pipeline (`Ctrl+Enter`)** within 2 seconds:

1. [**Web Image Prep & EXIF Strip**](https://zotrixhexawi-sudo.github.io/byteloom/#preset=web-photo-prep) — Resize → WebP (Strip EXIF) → Watermark → Batch Rename → ZIP
2. [**Self-Decrypting HTML Vault**](https://zotrixhexawi-sudo.github.io/byteloom/#preset=self-decrypt-vault) — Magic-Byte Forensics → Offline AES-256-GCM `.html` Vault
3. [**PDF Confidential Pack**](https://zotrixhexawi-sudo.github.io/byteloom/#preset=pdf-confidential-pack) — Merge PDFs → Wipe Hidden Metadata → Stamp `CONFIDENTIAL`
4. [**CSV Cleaner & PII Scrubber**](https://zotrixhexawi-sudo.github.io/byteloom/#preset=csv-pii-scrubber) — Deduplicate → Scrub Emails/Phones/Cards/JWTs/API Keys → Sorted JSON
5. [**Social Aspect & Contact Sheet**](https://zotrixhexawi-sudo.github.io/byteloom/#preset=social-contact-sheet) — `1:1` Smart Crop → Labeled 3-Column Editorial Contact Sheet
6. [**Batch QR Code Pack**](https://zotrixhexawi-sudo.github.io/byteloom/#preset=batch-qr-pack) — URLs List → 512px PNG QR Codes → SHA-256 Checksums → ZIP
7. [**Markdown to Print-Ready HTML**](https://zotrixhexawi-sudo.github.io/byteloom/#preset=markdown-editorial-report) — Markdown → Styled Standalone HTML + Integrity Checksum
8. [**Audio Normalizer & WAV Prep**](https://zotrixhexawi-sudo.github.io/byteloom/#preset=audio-voice-cleaner) — `-1 dBFS` Peak Normalize + Mono + 22 kHz Resample + Live Waveform

---

## Privacy Architecture

```text
  Your Files ──► Browser Memory (Uint8Array) ──► Topological DAG Runner ──► Local Blob Download
                        │                                                          │
                        └──────────── Zero Network Requests · Zero Servers ────────┘
```

- **Verify it yourself:** Open DevTools → **Network** tab (or turn on Airplane Mode after page load), drop sensitive files, and click **Run Pipeline**. Outbound file upload bytes stay strictly **`0 B`**.
- **Safe Recipe Sharing:** Clicking **Share Link** encodes only node topology and non-sensitive settings into `#recipe=...`. Passphrase inputs are automatically blanked before serialization, and user files never enter URLs or `localStorage`.

---

## Quick Start

```bash
# Clone the repository
git clone https://github.com/zotrixhexawi-sudo/byteloom.git
cd byteloom

# Install dependencies
npm install

# Start local dev server
npm run dev

# Run full engine test suite (9 Vitest suites)
npm test

# Build static production bundle (dist/)
npm run build
```

---

## Tech Stack

- **UI & Canvas:** React 19, TypeScript 5, Vite 6, Tailwind CSS 4, `@xyflow/react`, `lucide-react`
- **Local Engines:** Native Canvas 2D, WebCrypto API (`SubtleCrypto`), Pure-JS PCM WAV + WebAudio, `pdf-lib`, `PapaParse`, `JSZip`, `qrcode`, `marked`
- **Testing & CI:** Vitest (`jsdom`), GitHub Actions CI + GitHub Pages static deployment

---

## Contributing & License

Created & maintained by **Ahmed Zotrix** ([@zotrixhexawi-sudo](https://github.com/zotrixhexawi-sudo)).  
Adding a new local processing node takes 3 clean steps — see [CONTRIBUTING.md](./CONTRIBUTING.md).

Released under the [MIT License](./LICENSE).
