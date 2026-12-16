<div align="center">

<img src="./docs/byteloom-banner.svg" alt="ByteLoom — Local-First Visual File Pipeline Studio" width="100%" />

<br />
<br />

[![Live Demo](https://img.shields.io/badge/Launch_Live_Demo-C8401B?style=for-the-badge&logo=googlechrome&logoColor=white)](https://zotrixhexawi-sudo.github.io/byteloom/)
[![100% Local](https://img.shields.io/badge/100%25_Local-0_B_Uploaded-166534?style=for-the-badge)](https://zotrixhexawi-sudo.github.io/byteloom/)
[![Nodes](https://img.shields.io/badge/20_Processing_Nodes-18191B?style=for-the-badge)](#node-library)
[![License: MIT](https://img.shields.io/badge/License-MIT-4B4D54?style=for-the-badge)](./LICENSE)

**Next-Gen CyberChef — Weave Images, PDFs, CSV/JSON, PII Redaction & AES-256 into repeatable visual node graphs.**  
**Runs 100% offline inside your browser. Zero uploads. Zero servers. Zero limits.**

[Live Demo](https://zotrixhexawi-sudo.github.io/byteloom/) · [Node Library](#node-library) · [Built-in Recipes](#built-in-recipes) · [Privacy Proof](#privacy-architecture) · [Run Locally](#quick-start) · [Contributing](./CONTRIBUTING.md)

</div>

---

## Why ByteLoom?

Most online file tools force you to upload private documents, photos, or spreadsheets to ad-ridden servers — one manual step at a time. Automation tools like `n8n` are built for cloud webhooks, and classic `CyberChef` focuses on text/crypto without visual multi-file pipelines.

**ByteLoom bridges the gap:**

- **Visual Node Pipelines for Real Files:** Chain resize, EXIF stripping, WebP compression, PDF merging, metadata wiping, PII redaction, AES-256-GCM encryption, batch renaming, and ZIP packaging into one graph.
- **100% Client-Side Execution:** Powered by native Browser Canvas, WebCrypto (`PBKDF2` + `AES-256-GCM` + `SHA-256/512`), `pdf-lib`, `PapaParse`, and `JSZip`. Disconnect Wi-Fi after loading — everything still runs at native speed.
- **Live Per-Node Byte Telemetry:** Every node stamps exact file counts, byte deltas (`433 KB → 87.7 KB · −80%`), and execution time (`ms`) right on the canvas.
- **Interactive Before/After Inspector:** Inspect intermediate files at *any* step in the graph — including an interactive wipe slider comparing original vs. processed images, live JSON/CSV/text previews, and instant ZIP downloads.
- **Shareable Portable Recipes:** Export pipelines as `.byteloom.json` or copy a `#recipe=...` URL hash. Passphrases and user files are **never** included in shared links.
- **Native Bilingual UI (English LTR & Mirrored Arabic RTL):** Full logical layout mirroring with Right-to-Left graph flow and isolated LTR numeric/unit formatting, plus Daylight Workbench & Graphite Dark themes.

---

## Screenshots

### Daylight Architectural Workbench & Live Byte Telemetry
![ByteLoom Daylight Workbench](./docs/screenshots/byteloom-en-light.png)

### Interactive Before / After Comparison Slider
![ByteLoom Before and After Image Comparison](./docs/screenshots/byteloom-compare.png)

### Graphite Dark Console & Full Mirrored Arabic (RTL)
<table>
  <tr>
    <td width="50%">
      <strong>Graphite Dark Mode</strong><br />
      <img src="./docs/screenshots/byteloom-dark.png" alt="ByteLoom Graphite Dark Theme" width="100%" />
    </td>
    <td width="50%">
      <strong>Mirrored Arabic (RTL) Pipeline</strong><br />
      <img src="./docs/screenshots/byteloom-ar-rtl.png" alt="ByteLoom Arabic RTL Mode" width="100%" />
    </td>
  </tr>
</table>

---

## Node Library

ByteLoom ships with **20 real client-side nodes** across 7 categories (zero stubs, zero remote APIs):

| Category | Nodes | Capabilities |
|---|---|---|
| **Input** | `Batch File Input` | Drag-and-drop multiple files, optional extension filter, or 1-click synthetic demo packs |
| **Images** | `Resize Image`, `Convert & Strip EXIF`, `Image Watermark`, `Tone & Rotate` | Max dimension fit, WebP/JPEG/PNG quality compression with automatic GPS/EXIF strip, corner/diagonal/tiled watermarks, grayscale/sepia/contrast/invert + exact 90° rotation |
| **PDF** | `Merge PDFs`, `Extract PDF Pages`, `Strip PDF Metadata`, `Stamp PDF Watermark`, `Images to PDF` | Sequential PDF merge, `1-2, 5` page extraction, wipe Author/Creator/Producer/Timestamps, diagonal stamp across every page, A4 multi-page image binder |
| **CSV & JSON** | `CSV to JSON`, `JSON to CSV`, `Deduplicate & Filter` | RFC-4180 CSV↔JSON conversion, dynamic typing, deduplicate by key column or full row, column substring filtering |
| **Privacy** | `PII & Secret Redactor` | Offline deterministic scanner for Emails, Phones, Credit Cards, IPv4, JWT tokens, and API keys (`sk_live_`, `ghp_`, `AKIA`, `AIza`) with Partial Mask, `[REDACTED]`, or Deterministic Pseudonym modes |
| **Text & Crypto** | `Encode / Decode`, `Regex Replace`, `SHA Checksum`, `AES-256-GCM Vault` | Base64/Hex/URL codecs, multi-flag regex transforms, WebCrypto SHA-256/512 `CHECKSUMS.txt` manifests, PBKDF2 + AES-256-GCM encrypt/decrypt roundtrip (`.blenc`) |
| **Output** | `Batch Rename`, `Export / ZIP Bundle` | Pattern renaming (`{name}_{index}_{date}.{ext}`, slug/lowercase), ZIP archive packaging or individual file download |

---

## Built-in Recipes

Open the [Live Demo](https://zotrixhexawi-sudo.github.io/byteloom/) and hit **Run Pipeline** (`Ctrl+Enter`) immediately — synthetic local demo files are generated on-device so you can test every workflow in 2 seconds:

1. **Web Image Prep & EXIF Strip** — `Input → Resize (960px) → Strip EXIF & WebP (80%) → Watermark → Batch Rename → ZIP`
2. **PDF Confidential Pack** — `PDFs → Merge → Strip Hidden Metadata → Diagonal "CONFIDENTIAL" Stamp → Export`
3. **CSV Cleaner & PII Scrubber** — `CSV → Deduplicate by Email → Scrub Emails/Phones/Cards/JWTs/API Keys → Pretty JSON`
4. **AES-256 Vault & SHA Checksum** — `Files → AES-256-GCM Encrypt → Generate SHA-256 Checksums → Sealed ZIP`
5. **Images to Print-Ready PDF** — `Images → Monochrome Tone → Bind A4 Multi-Page PDF → Export`

---

## Privacy Architecture

```text
  Your Files ──► Browser Memory (Uint8Array) ──► DAG Topological Runner ──► Local Blob Download
                        │                                                          │
                        └──────────── Zero Network Requests · Zero Servers ────────┘
```

- **Verify it yourself:** Open DevTools → **Network** tab (or switch on Airplane Mode after page load), drop private files, and click **Run Pipeline**. Outbound upload bytes will stay strictly **`0 B`**.
- **Safe Recipe Sharing:** Clicking **Share Link** encodes only the node graph structure and non-sensitive settings into `#recipe=...`. Passphrase fields (`crypto-aes`) are automatically blanked before serialization, and file payloads are never serialized.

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

# Run engine test suite (Vitest)
npm test

# Build static production bundle (dist/)
npm run build
```

---

## Tech Stack

- **UI & Canvas:** React 19, TypeScript 5, Vite 6, Tailwind CSS 4, `@xyflow/react`, `lucide-react`
- **Local Engines:** Native Canvas 2D, WebCrypto API (`SubtleCrypto`), `pdf-lib`, `PapaParse`, `JSZip`
- **Testing & CI:** Vitest (`jsdom`), GitHub Actions CI + automated GitHub Pages deployment

---

## Contributing & License

Contributions, new client-side processing nodes, and recipe templates are warmly welcomed — see [CONTRIBUTING.md](./CONTRIBUTING.md) to add a node in 3 steps.

Released under the [MIT License](./LICENSE).
