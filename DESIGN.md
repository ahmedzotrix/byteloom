# ByteLoom — Design System (`DESIGN.md`)

## Visual Direction
**Architectural Drafting Workbench** (`Operate` mode) with an optional **Graphite Dark Console** mode. Designed for tactile precision, immediate task clarity, zero upload trust, and full mirrored English (LTR) + Arabic (RTL) parity.

## Palette Tokens

### Daylight Workbench (`:root`)
| Token | Value | Role |
|---|---|---|
| `--canvas-bg` | `#F3F2EE` | Warm architectural stone node canvas |
| `--canvas-dots` | `#D0CDC3` | 22px drafting dot grid |
| `--surface-panel` | `#FAF9F6` | Node Library & Inspector side rails |
| `--surface-elevated` | `#FFFFFF` | Node cards, inputs, preview frames |
| `--surface-subtle` | `#ECEAE3` | Telemetry footers, inset controls |
| `--border-hairline` | `#DAD7CE` | 1px panel and card dividers |
| `--ink-primary` | `#18191B` | Primary headings and body copy (`15.4:1` on paper) |
| `--ink-secondary` | `#4B4D54` | Secondary labels and specs (`7.1:1`) |
| `--ink-muted` | `#656870` | Helper notes and captions (`5.0:1`, WCAG AA) |
| `--header-bg` | `#18191B` | Committed Obsidian top command bar |
| `--accent` | `#C8401B` | Signal Vermilion primary button fill (`4.99:1` with white) |
| `--accent-text` | `#A93414` | Signal Vermilion text/badge ink (`5.60:1` on `#FBE9E2`, `6.60:1` on white) |

### Graphite Dark (`[data-theme="dark"]`)
| Token | Value | Role |
|---|---|---|
| `--canvas-bg` | `#121315` | Neutral matte graphite ground (zero navy, zero neon) |
| `--surface-panel` | `#181A1D` | Hairline-separated side rails |
| `--surface-elevated` | `#1F2226` | Active node cards and preview containers |
| `--border-hairline` | `#2E323A` | 1px panel seam |
| `--ink-primary` | `#F2F0EB` | Primary warm off-white ink |
| `--accent` | `#C8401B` | Signal Vermilion primary action fill (`4.99:1` with white) |
| `--accent-text` | `#F27D59` | High-contrast warm vermilion label/badge ink (`6.52:1` on dark panel) |
| `--edge-stroke` | `#6E7482` | Crisp graph wires (`3.97:1` on `#121315`, WCAG AA non-text) |

### Functional Domain Category Hues
- **Input:** `#334155` / `#94A3B8`
- **Images:** `#1E5AA8` / `#60A5FA`
- **PDF:** `#B84426` / `#F07B5B`
- **CSV & JSON:** `#1B7A54` / `#4ADE80`
- **Privacy:** `#9E2A4B` / `#F47296`
- **Text & Crypto:** `#9A6510` / `#FBBF24`
- **Output:** `#2C2E33` / `#CBD5E1`

## Typography
- **UI Family (Latin + Arabic):** `Rubik`, system-ui fallback — unified geometric-humanist sans with matched Latin & Arabic optical weight.
- **Technical / Tabular Figures:** `JetBrains Mono` (`font-variant-numeric: tabular-nums`) reserved strictly for byte sizes, deltas, execution latency (`ms`), regex patterns, and hashes.

## RTL / BiDi Architecture
- Logical CSS properties (`padding-inline`, `border-inline-start/end`, `inset-inline-start/end`, `text-start`) mirror the entire 3-pane shell natively under `<html dir="rtl">`.
- Canvas pointer coordinates keep internal LTR math while node positions mirror horizontally (`maxX - x + minX`) and React Flow handles flip (`Position.Right` input → `Position.Left` output) so Arabic pipelines read naturally Right-to-Left.
- All numeric metrics and units (`128 KB`, `−77%`, `24 ms`, `0 B`) are wrapped in `dir="ltr"` / Unicode LRI (`\u2066...\u2069`) isolation so units never invert.
