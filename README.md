<div align="center">

<img src="./docs/byteloom-banner.svg" alt="ByteLoom v3.0 — 40-Node Local Visual File Pipeline Studio" width="100%" />

<br />
<br />

[![Live Demo](https://img.shields.io/badge/Launch_Live_Demo-C8401B?style=for-the-badge&logo=googlechrome&logoColor=white)](https://ahmedzotrix.github.io/byteloom/)
[![100% Local](https://img.shields.io/badge/100%25_Local-0_B_Uploaded-166534?style=for-the-badge)](#privacy-architecture)
[![40 Nodes](https://img.shields.io/badge/40_Local_Nodes-18191B?style=for-the-badge)](#node-library-40-client-side-nodes)
[![PWA + CLI](https://img.shields.io/badge/Offline_PWA_+_CLI-1E5AA8?style=for-the-badge)](#offline-pwa--cli-companion)
[![License: MIT](https://img.shields.io/badge/License-MIT-4B4D54?style=for-the-badge)](./LICENSE)

**Next-Gen CyberChef — 40-node local visual studio for Smart Routing, Images & Animated GIFs, Background Cutouts, PDF.js Pixel Redaction, SQLite-WASM SQL, Bilingual Arabic/English OCR, Audio WAV, Video Frames, PII Scrubbing & Zero-Server Self-Decrypting HTML Vaults.**  
**Runs 100% offline inside your browser as an installable PWA + CLI. Zero uploads. Zero servers. Zero limits.**

[Live Demo](https://ahmedzotrix.github.io/byteloom/) · [40-Node Library](#node-library-40-client-side-nodes) · [12 Curated Recipes](#12-built-in-recipes) · [Self-Decrypting Vaults](#signature-feature-zero-server-self-decrypting-html-vaults) · [CLI Companion](#offline-pwa--cli-companion) · [Quick Start](#quick-start)

</div>

---

## Why ByteLoom v3.0?

Online converters force you to upload private documents, photos, spreadsheets, and audio to ad-ridden servers — one repetitive manual step at a time. Automation platforms like `n8n` target cloud webhooks, while classic `CyberChef` focuses on text/crypto without visual multi-branch file pipelines.

**ByteLoom v3.0 delivers a desktop-class visual pipeline studio strictly inside local browser memory:**

- **40 Real Client-Side Nodes across 9 Domains** — Smart multi-port routing, Images/GIF/Cutout, PDF.js rendering & true pixel redaction, SQLite-WASM SQL analytics, Bilingual Arabic/English Tesseract OCR, Audio WAV, Video frame extraction, QR, Markdown, PII scrubbing, Magic-Byte forensics, and AES-256-GCM vaults.
- **True Multi-Branch Routing & Sticky Notes** — Drop a mixed folder (`PNG + PDF + CSV`) into **`Smart File Router`** and watch ByteLoom split files down 4 dedicated parallel branches simultaneously.
- **Zero-Server Self-Decrypting HTML Vaults** — Encrypt any files with `PBKDF2 (120k) + AES-256-GCM` into **one standalone offline `.html` file** anyone can unlock on any phone or PC without installing software.
- **Lazy-Loaded WASM Architecture** — Heavy engines (`sql.js`, `pdfjs-dist`, `tesseract.js`) stay at **`0 KB`** on initial load and stream cleanly from local static assets only when invoked.
- **Smart Upstream Caching, Live Auto-Run & Execution Waterfall** — Tweak downstream parameters and re-run in `0 ms` on unchanged upstream nodes, cancel mid-run cleanly (`AbortController`), and profile every step inside the Inspector **Execution Waterfall**.
- **Installable Offline PWA + CLI Companion + Embed Mode (`?embed=1`)** — Install directly as an offline app, inspect/validate recipes from Terminal (`node cli/byteloom.mjs`), or embed live recipes inside docs.
- **Native Bilingual UI (English LTR & Mirrored Arabic RTL)** — True layout mirroring, Right-to-Left multi-port handle snapping, isolated LTR numerals/units, plus **Daylight Workbench** and **Graphite Dark** WCAG 2.2 AA themes.

---

## Live Screenshots

### Multi-Branch Smart File Router, Sticky Notes & Execution Waterfall Profile
![ByteLoom v3.0 Smart File Router and Execution Waterfall](./docs/screenshots/byteloom-v3-router.png)

### 12-Recipe Community Gallery & Live SQLite-WASM SQL Analytics over CSV
<table>
  <tr>
    <td width="50%">
      <strong>Searchable 12-Recipe Gallery</strong><br />
      <img src="./docs/screenshots/byteloom-v3-gallery.png" alt="ByteLoom v3.0 Recipe Gallery" width="100%" />
    </td>
    <td width="50%">
      <strong>Real SQLite-WASM <code>GROUP BY</code> over Local CSV</strong><br />
      <img src="./docs/screenshots/byteloom-v3-sql.png" alt="ByteLoom v3.0 SQLite WASM Query" width="100%" />
    </td>
  </tr>
</table>

### Offline Background Cutout Checkerboard, Graphite Dark & Mirrored Arabic (RTL)
<table>
  <tr>
    <td width="33.3%">
      <strong>Transparent Cutout + Wipe Slider</strong><br />
      <img src="./docs/screenshots/byteloom-v3-cutout.png" alt="ByteLoom Offline Background Cutout" width="100%" />
    </td>
    <td width="33.3%">
      <strong>Graphite Dark Mode</strong><br />
      <img src="./docs/screenshots/byteloom-dark.png" alt="ByteLoom Graphite Dark" width="100%" />
    </td>
    <td width="33.3%">
      <strong>Mirrored Arabic (RTL)</strong><br />
      <img src="./docs/screenshots/byteloom-ar-rtl.png" alt="ByteLoom Arabic RTL" width="100%" />
    </td>
  </tr>
</table>

---

## Signature Feature: Zero-Server Self-Decrypting HTML Vaults

Need to send private contracts, ID scans, `.env` secrets, or archives over Email, WhatsApp, or USB without asking the recipient to install GPG or VeraCrypt?

1. Open [**Self-Decrypting HTML Vault**](https://ahmedzotrix.github.io/byteloom/#preset=self-decrypt-vault) and drop your files.
2. ByteLoom derives a 256-bit key locally (`PBKDF2-SHA256`, 120,000 iterations, random salt & IV), encrypts with **`AES-256-GCM`**, and compiles **one standalone `sealed-vault.html` file** with zero external scripts.
3. Send that single `.html` file anywhere — the recipient opens it **completely offline** in any browser, enters the passphrase, and downloads the decrypted files directly from memory.

---

## Node Library (40 Client-Side Nodes)

| Category | Nodes | Capabilities |
|---|---|---|
| **Input (1)** | `Batch File Input` | Multi-file dropzone, optional extension filter, or 1-click synthetic demo packs |
| **Routing & Flow (3)** | `Smart File Router` (4-port), `Conditional Filter Split` (2-port), `Sticky Note` | Route mixed batches into parallel Images/PDF/Data/Other branches; split by size KB, filename regex, or MIME; annotate graphs |
| **Images & GIF (9)** | `Resize Image`, `Convert & Strip EXIF`, `Background Cutout`, `Aspect Crop & Pad`, `Contact Sheet Grid`, `Animated GIF Builder`, `SVG Minify & Raster`, `Image Watermark`, `Tone & Rotate` | WebP/JPEG/PNG + EXIF strip, border-seeded transparent cutout + alpha feathering, `1:1`/`16:9`/`9:16`/`4:5` framing, contact sheets, quantized `GIF89a` animations, SVG minify / `2x–4x` PNG raster, watermarks & filters |
| **PDF Studio (8)** | `Merge PDFs`, `Extract PDF Pages`, `Split PDF into Pages`, `PDF to Images` *(WASM)*, `True PDF Pixel Redact` *(WASM)*, `Strip PDF Metadata`, `Stamp PDF Watermark`, `Images to PDF` | Sequential merge, page range extract, burst single pages, Mozilla PDF.js page-to-PNG/WebP, unrecoverable rasterized pixel redaction (0 selectable text), wipe metadata headers/dates, diagonal stamp, A4 portfolio binder |
| **SQL, CSV & JSON (6)** | `SQL Query (SQLite WASM)` *(WASM)*, `CSV to JSON`, `JSON to CSV`, `JSON Query & Sort`, `Deduplicate & Filter`, `Unified Diff Compare` | Real SQLite 3 `SELECT`/`GROUP BY`/`JOIN` over local CSV/JSON tables, RFC-4180 conversion, recursive key sort & dot-path extraction, row dedupe/filter, LCS unified diff |
| **Privacy, OCR & Audit (3)** | `PII & Secret Redactor`, `Bilingual OCR (EN / AR)` *(WASM)*, `Magic-Byte Forensics` | Offline scrubbing for Emails, Phones, Cards, IPv4, JWTs & API keys; lazy-loaded Tesseract.js Arabic/English OCR; binary magic-byte detection, spoofed extension alerts, Shannon entropy & SHA-256 |
| **Crypto & Vaults (5)** | `Self-Decrypting HTML Vault`, `AES-256-GCM Cipher`, `SHA Checksum`, `Encode / Decode`, `Regex Replace` | Standalone offline HTML vaults, `.blenc` encrypt/decrypt roundtrip, SHA-256/512 `CHECKSUMS.txt`, Base64/Hex/URL codecs, multi-flag regex |
| **Audio, Video & QR (4)** | `Audio Normalize & Trim`, `Video Frame Extractor`, `Batch QR Generator`, `Markdown to HTML Doc` | Local PCM WAV trim + `-1 dBFS` normalize + mono + resample + 56-bar waveform; native browser MP4/WebM keyframe extractor; batch 512px PNG/SVG QR codes; print-ready standalone HTML docs |
| **Archives & Export (3)** | `Unzip Archive`, `Batch Rename`, `Export / ZIP Bundle` | Extract `.zip` contents into downstream nodes, pattern rename (`{name}_{index}_{date}.{ext}`), ZIP bundle or individual download |

---

## 12 Built-in Recipes

Open the **Gallery** modal inside the app (or click any deep link below) — synthetic local demo files load automatically so you can press **`Ctrl+Enter`** immediately:

1. [**Web Image Prep & EXIF Strip**](https://ahmedzotrix.github.io/byteloom/#preset=web-photo-prep)
2. [**Mixed Folder Smart Router**](https://ahmedzotrix.github.io/byteloom/#preset=smart-folder-router) *(3 parallel branches + Sticky Note)*
3. [**SQLite-WASM Analytics on CSV**](https://ahmedzotrix.github.io/byteloom/#preset=sqlite-csv-analytics)
4. [**Self-Decrypting HTML Vault**](https://ahmedzotrix.github.io/byteloom/#preset=self-decrypt-vault)
5. [**Animated GIF Storyboard**](https://ahmedzotrix.github.io/byteloom/#preset=animated-gif-storyboard)
6. [**Offline Background Cutout**](https://ahmedzotrix.github.io/byteloom/#preset=bg-cutout-studio)
7. [**PDF Confidential Pack**](https://ahmedzotrix.github.io/byteloom/#preset=pdf-confidential-pack)
8. [**True PDF Pixel Redaction**](https://ahmedzotrix.github.io/byteloom/#preset=pdf-true-pixel-redact)
9. [**Unzip → Scrub PII → Re-ZIP**](https://ahmedzotrix.github.io/byteloom/#preset=unzip-scrub-repack)
10. [**Audio Normalizer & WAV Prep**](https://ahmedzotrix.github.io/byteloom/#preset=audio-voice-cleaner)
11. [**Batch QR Code Pack**](https://ahmedzotrix.github.io/byteloom/#preset=batch-qr-pack)
12. [**Markdown to Print-Ready HTML**](https://ahmedzotrix.github.io/byteloom/#preset=markdown-editorial-report)

---

## Offline PWA & CLI Companion

- **Installable PWA:** ByteLoom ships with `manifest.webmanifest` + Service Worker (`sw.js`) caching core assets and local WASM binaries so it runs as a standalone desktop/mobile app completely offline.
- **Embeddable Widget Mode:** Append `?embed=1#preset=smart-folder-router` to embed a clean interactive workbench inside documentation or blog posts.
- **Node CLI Companion (`cli/byteloom.mjs`):**
  ```bash
  # Inspect binary magic bytes, Shannon entropy & SHA-256 locally
  node cli/byteloom.mjs inspect ./document.pdf ./archive.zip

  # Validate any exported .byteloom.json recipe graph & check for cycles
  node cli/byteloom.mjs validate ./recipe.byteloom.json
  ```

---

## Privacy Architecture

```text
  Your Files ──► Browser Memory / Local WASM ──► Multi-Port DAG + Cache ──► Local Blob Download
                        │                                                          │
                        └──────────── Zero Network Uploads · Zero Servers ─────────┘
```

- **Verify it yourself:** Open DevTools → **Network** tab (or switch on Airplane Mode after page load), drop sensitive files, and click **Run Pipeline**. Outbound file uploads stay strictly **`0 B`**.
- **Safe Recipe Sharing:** Clicking **Share Link** encodes only node topology and non-sensitive settings into `#recipe=...`. Passphrase inputs are stripped automatically before serialization, and user files never leave RAM.

---

## Quick Start

```bash
git clone https://github.com/ahmedzotrix/byteloom.git
cd byteloom
npm install

# Local development server
npm run dev

# Full v3.0 automated test suite (14 Vitest suites)
npm test

# Production static bundle (dist/)
npm run build
```

---

## Contributing & License

Created & maintained by **Ahmed Zotrix** ([@ahmedzotrix](https://github.com/ahmedzotrix)).  
Adding a new local processing node takes 3 clean steps — see [CONTRIBUTING.md](./CONTRIBUTING.md).

Released under the [MIT License](./LICENSE).
