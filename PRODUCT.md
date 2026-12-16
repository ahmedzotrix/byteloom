# ByteLoom — Product Context

## Product
- **Name:** ByteLoom
- **One-liner:** Local-first visual node-based file processing studio that runs 100% inside the browser — zero uploads, zero servers, zero limits.
- **Platform:** Web application (desktop-first workbench, responsive mobile/tablet fallback), static bundle deployed on GitHub Pages.
- **Languages:** English (LTR, default) and Arabic (RTL, full mirrored layout with LTR numeric/unit isolation).
- **License:** MIT Open Source (published under GitHub `zotrixhexawi-sudo/byteloom`).

## Audience & Usage Scene
- **Who:** Developers, designers, students, journalists, office workers, and privacy-conscious users who routinely batch-process files (resizing/converting/stripping EXIF from photos, merging/splitting/watermarking/redacting PDFs, cleaning/deduplicating/masking CSV/JSON datasets, encrypting/hashing/encoding text, zipping outputs).
- **Real scene:** Sitting at a laptop in daylight or a bright/neutral workspace with a folder of 20–100 messy files that need 3–5 repeatable transformations without uploading sensitive data to ad-ridden online converters or installing heavy desktop tools.
- **Frequency:** Daily or weekly repeat workflows saved and shared as portable `.json` or URL-encoded recipe pipelines.

## Core Jobs & Capabilities (100% Local Client-Side Execution)
1. **Batch Input & Sample Starter:** Drag-and-drop multiple files (images, PDFs, CSV/JSON, text) OR click 1-click built-in sample packs so first-time visitors experience a real multi-file pipeline execution within 5 seconds.
2. **Visual Node Pipeline Canvas:** Interactive node graph (add, connect, reorder, toggle bypass, configure parameters inline, live per-node item count/size delta/duration/status badges).
3. **Real Local Processing Nodes (Zero Mocks):**
   - **Image Engine:** Resize/Scale, Format Convert (WebP/PNG/JPEG) + Compression Quality, Strip EXIF/Metadata (canvas re-encode), Text Watermark, Grayscale/Tone & Filters, Rotate/Flip.
   - **PDF Engine (`pdf-lib`):** Merge PDFs into one, Split / Extract Page Range, Add Text Watermark/Stamp, Strip PDF Metadata (Author/Creator/Producer), Images-to-PDF Binder.
   - **Data Engine (CSV/JSON):** CSV <-> JSON Converter, Deduplicate Rows, Filter / Select Columns, PII Privacy Masker (redact emails, phone numbers, credit cards, IPs, JWT/API keys via deterministic regex rules).
   - **Text & Crypto Engine (CyberChef heritage):** Base64 / URL / Hex Encode-Decode, SHA-256 / SHA-512 Cryptographic Hash, AES-GCM Encrypt / Decrypt (Web Crypto API), Find & Replace / Regex Transform.
   - **Output & Packaging:** Batch Rename Pattern (`{name}_{index}_{date}.{ext}`), Bundle into ZIP (`jszip`) or Download Individual Files, Live Inspector (Side-by-side Before/After preview + exact byte-savings diff).
4. **Portable Shareable Recipes:** Built-in one-click curated recipe templates + Export/Import `.byteloom.json` + Shareable Recipe Link (URL hash encoding of pipeline graph — never includes user files!).
5. **Offline Privacy Guarantee:** Zero network requests for file data; verifiable offline indicator (`100% Local · 0 B Uploaded`).

## Success Criteria & Anti-Goals
- **Success:** A first-time visitor arriving from GitHub README understands the mechanism in 3 seconds, clicks "Run Sample Pipeline" or drops real files, watches files flow through nodes with real byte-size reduction and instant downloadable results, and immediately wants to star the repo.
- **Anti-Goals:** Never upload files to a backend; never fake/mock node processing; never use generic dark-navy + neon purple/cyan "AI tool" slop; never break RTL mirroring or flip numbers/units in Arabic mode.

## Assumptions (Inferred from User Brief)
- User asked for full end-to-end implementation, GitHub publishing, and profile setup directly; visual world and architecture decisions are resolved cleanly using Operate-mode craft principles.
