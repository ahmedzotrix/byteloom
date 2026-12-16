import { NODE_MAP } from './registry';
import type { PipelineEdgeRecord, PipelineNodeRecord, RecipeSchema } from './types';

export const BUILTIN_RECIPES: RecipeSchema[] = [
  {
    version: 1,
    id: 'web-photo-prep',
    tag: 'images',
    name: { en: 'Web Image Prep & EXIF Strip', ar: 'تجهيز صور الويب ومسح EXIF' },
    description: {
      en: 'Resize photos, strip GPS/EXIF via WebP compression, stamp brand watermark, rename, and bundle as ZIP.',
      ar: 'تصغير الصور، مسح بيانات EXIF والتحويل لـ WebP، إضافة علامة مائية، إعادة التسمية، وحزمها في ZIP.',
    },
    samplePack: 'images',
    nodes: [
      { id: 'n1', typeId: 'input-files', position: { x: 40, y: 120 }, config: { filterExt: '' } },
      { id: 'n2', typeId: 'image-resize', position: { x: 310, y: 40 }, config: { maxWidth: 960, maxHeight: 960, maintainAspect: true } },
      { id: 'n3', typeId: 'image-convert', position: { x: 580, y: 40 }, config: { format: 'image/webp', quality: 80 } },
      { id: 'n4', typeId: 'image-watermark', position: { x: 310, y: 240 }, config: { text: 'BYTELOOM LOCAL', position: 'bottom-end', opacity: 50, fontSize: 28 } },
      { id: 'n5', typeId: 'batch-rename', position: { x: 580, y: 240 }, config: { pattern: '{name}_{index}.{ext}', caseTransform: 'slug' } },
      { id: 'n6', typeId: 'output-export', position: { x: 860, y: 140 }, config: { bundleAsZip: true, zipName: 'web-ready-images.zip' } },
    ],
    edges: [
      { id: 'e1-2', source: 'n1', target: 'n2' },
      { id: 'e2-3', source: 'n2', target: 'n3' },
      { id: 'e3-4', source: 'n3', target: 'n4' },
      { id: 'e4-5', source: 'n4', target: 'n5' },
      { id: 'e5-6', source: 'n5', target: 'n6' },
    ],
  },
  {
    version: 1,
    id: 'smart-folder-router',
    tag: 'routing',
    name: { en: 'Mixed Folder Smart Router', ar: 'الموجّه الذكي للمجلد المختلط' },
    description: {
      en: 'Drop a mixed batch (Images + PDFs + CSVs) — automatically routes each type down its own parallel branch!',
      ar: 'اسحب ملفات مختلطة (صور + PDF + CSV) فتُوجّه تلقائياً إلى 3 فروع معالجة متوازية في وقت واحد!',
    },
    samplePack: 'mixed',
    nodes: [
      { id: 'r1', typeId: 'input-files', position: { x: 30, y: 185 }, config: { filterExt: '' } },
      { id: 'r2', typeId: 'route-by-type', position: { x: 310, y: 155 }, config: {} },
      { id: 'r3', typeId: 'image-convert', position: { x: 615, y: 20 }, config: { format: 'image/webp', quality: 80 } },
      { id: 'r4', typeId: 'pdf-strip-meta', position: { x: 615, y: 185 }, config: { clearDates: true } },
      { id: 'r5', typeId: 'pii-redact', position: { x: 615, y: 350 }, config: { mode: 'mask', redactEmails: true, redactPhones: true, redactSecrets: true, redactIps: true } },
      { id: 'r6', typeId: 'output-export', position: { x: 915, y: 185 }, config: { bundleAsZip: true, zipName: 'clean-mixed-folder.zip' } },
      {
        id: 'rnote',
        typeId: 'note-card',
        position: { x: 30, y: 345 },
        config: {
          title: 'Multi-Branch DAG',
          body: 'Images → WebP (EXIF stripped) · PDFs → Metadata wiped · CSV → PII scrubbed → Merged into 1 clean ZIP.',
        },
      },
    ],
    edges: [
      { id: 'er1-2', source: 'r1', target: 'r2' },
      { id: 'er2-img', source: 'r2', sourceHandle: 'images', target: 'r3' },
      { id: 'er2-pdf', source: 'r2', sourceHandle: 'pdfs', target: 'r4' },
      { id: 'er2-data', source: 'r2', sourceHandle: 'data', target: 'r5' },
      { id: 'er3-6', source: 'r3', target: 'r6' },
      { id: 'er4-6', source: 'r4', target: 'r6' },
      { id: 'er5-6', source: 'r5', target: 'r6' },
    ],
  },
  {
    version: 1,
    id: 'sqlite-csv-analytics',
    tag: 'data',
    name: { en: 'SQLite-WASM Analytics on CSV', ar: 'تحليل CSV باستعلام SQLite محلي' },
    description: {
      en: 'Deduplicate CSV rows, scrub PII, and execute real SQLite 3 GROUP BY analytics directly inside browser WASM.',
      ar: 'إزالة التكرار وطمس البيانات الحساسة وتشغيل استعلامات SQLite حقيقية على CSV داخل المتصفح.',
    },
    samplePack: 'csv',
    nodes: [
      { id: 'sq1', typeId: 'input-files', position: { x: 40, y: 130 }, config: { filterExt: 'csv' } },
      { id: 'sq2', typeId: 'data-dedupe-filter', position: { x: 325, y: 130 }, config: { dedupeColumn: 'email', filterColumn: '', filterContains: '' } },
      { id: 'sq3', typeId: 'pii-redact', position: { x: 610, y: 130 }, config: { mode: 'mask', redactEmails: true, redactPhones: true, redactSecrets: true, redactIps: true } },
      {
        id: 'sq4',
        typeId: 'sql-query-table',
        position: { x: 895, y: 130 },
        config: {
          query: 'SELECT status, COUNT(*) AS accounts FROM data GROUP BY status ORDER BY accounts DESC',
          outputFormat: 'json',
        },
      },
    ],
    edges: [
      { id: 'esq1-2', source: 'sq1', target: 'sq2' },
      { id: 'esq2-3', source: 'sq2', target: 'sq3' },
      { id: 'esq3-4', source: 'sq3', target: 'sq4' },
    ],
  },
  {
    version: 1,
    id: 'self-decrypt-vault',
    tag: 'crypto',
    name: { en: 'Self-Decrypting HTML Vault', ar: 'خزنة HTML ذاتية الفك' },
    description: {
      en: 'Inspect magic bytes & SHA-256, then seal all files with AES-256-GCM inside ONE standalone offline .html file.',
      ar: 'فحص البصمة الثنائية وتشفير الملفات بـ AES-256-GCM داخل ملف HTML واحد مستقل يعمل بدون إنترنت.',
    },
    samplePack: 'secrets',
    nodes: [
      { id: 'v1', typeId: 'input-files', position: { x: 40, y: 120 }, config: { filterExt: '' } },
      { id: 'v2', typeId: 'file-forensics', position: { x: 325, y: 120 }, config: { keepOriginals: true } },
      {
        id: 'v3',
        typeId: 'self-decrypt-html',
        position: { x: 615, y: 120 },
        config: { vaultTitle: 'Sealed Delivery Vault', outputName: 'sealed-vault.html', passphrase: 'demo-vault-passphrase' },
      },
      { id: 'v4', typeId: 'output-export', position: { x: 905, y: 120 }, config: { bundleAsZip: false, zipName: 'vault.zip' } },
    ],
    edges: [
      { id: 'ev1-2', source: 'v1', target: 'v2' },
      { id: 'ev2-3', source: 'v2', target: 'v3' },
      { id: 'ev3-4', source: 'v3', target: 'v4' },
    ],
  },
  {
    version: 1,
    id: 'animated-gif-storyboard',
    tag: 'images',
    name: { en: 'Animated GIF Storyboard', ar: 'صانع GIF متحرك من الصور' },
    description: {
      en: 'Frame photos to clean 1:1 squares and compile a smooth looping animated GIF 100% client-side.',
      ar: 'تأطير الصور إلى مربعات 1:1 وتحويلها إلى ملف GIF متحرك محلياً بالكامل.',
    },
    samplePack: 'images',
    nodes: [
      { id: 'gf1', typeId: 'input-files', position: { x: 40, y: 130 }, config: { filterExt: '' } },
      { id: 'gf2', typeId: 'image-crop-pad', position: { x: 325, y: 130 }, config: { aspectRatio: '1:1', fitMode: 'cover', matteColor: '#18191B' } },
      { id: 'gf3', typeId: 'images-to-gif', position: { x: 615, y: 130 }, config: { width: 480, fps: 1.5, loop: true, outputName: 'byteloom-demo.gif' } },
      { id: 'gf4', typeId: 'output-export', position: { x: 905, y: 130 }, config: { bundleAsZip: false, zipName: 'gif.zip' } },
    ],
    edges: [
      { id: 'egf1-2', source: 'gf1', target: 'gf2' },
      { id: 'egf2-3', source: 'gf2', target: 'gf3' },
      { id: 'egf3-4', source: 'gf3', target: 'gf4' },
    ],
  },
  {
    version: 1,
    id: 'bg-cutout-studio',
    tag: 'images',
    name: { en: 'Offline Background Cutout', ar: 'إزالة الخلفية وتفريغ الصور' },
    description: {
      en: 'Remove solid backdrops offline with adaptive edge feathering and inspect transparent cutouts on a checkerboard.',
      ar: 'إزالة الخلفيات الموحدة محلياً مع تنعيم الحواف ومعاينة الشفافية فوراً.',
    },
    samplePack: 'images',
    nodes: [
      { id: 'bg1', typeId: 'input-files', position: { x: 40, y: 130 }, config: { filterExt: '' } },
      { id: 'bg2', typeId: 'image-resize', position: { x: 325, y: 130 }, config: { maxWidth: 960, maxHeight: 960, maintainAspect: true } },
      { id: 'bg3', typeId: 'ai-remove-bg', position: { x: 615, y: 130 }, config: { tolerance: 34, feather: 14, format: 'image/png' } },
      { id: 'bg4', typeId: 'output-export', position: { x: 905, y: 130 }, config: { bundleAsZip: true, zipName: 'cutouts-transparent.zip' } },
    ],
    edges: [
      { id: 'ebg1-2', source: 'bg1', target: 'bg2' },
      { id: 'ebg2-3', source: 'bg2', target: 'bg3' },
      { id: 'ebg3-4', source: 'bg3', target: 'bg4' },
    ],
  },
  {
    version: 1,
    id: 'pdf-confidential-pack',
    tag: 'pdf',
    name: { en: 'PDF Confidential Pack', ar: 'تجهيز حزمة PDF سرية' },
    description: {
      en: 'Merge multiple PDFs, wipe hidden author & software metadata, stamp CONFIDENTIAL across every page, and export.',
      ar: 'دمج عدة ملفات PDF، مسح بيانات المؤلف والبرنامج المخفية، وختم كل صفحة بعلامة سرية.',
    },
    samplePack: 'pdfs',
    nodes: [
      { id: 'p1', typeId: 'input-files', position: { x: 40, y: 120 }, config: { filterExt: 'pdf' } },
      { id: 'p2', typeId: 'pdf-merge', position: { x: 320, y: 120 }, config: { outputName: 'q4-board-brief.pdf' } },
      { id: 'p3', typeId: 'pdf-strip-meta', position: { x: 600, y: 50 }, config: { clearDates: true } },
      { id: 'p4', typeId: 'pdf-watermark', position: { x: 600, y: 230 }, config: { text: 'CONFIDENTIAL', opacity: 22 } },
      { id: 'p5', typeId: 'output-export', position: { x: 890, y: 120 }, config: { bundleAsZip: false, zipName: 'pdf-pack.zip' } },
    ],
    edges: [
      { id: 'ep1-2', source: 'p1', target: 'p2' },
      { id: 'ep2-3', source: 'p2', target: 'p3' },
      { id: 'ep3-4', source: 'p3', target: 'p4' },
      { id: 'ep4-5', source: 'p4', target: 'p5' },
    ],
  },
  {
    version: 1,
    id: 'pdf-true-pixel-redact',
    tag: 'privacy',
    name: { en: 'True PDF Pixel Redaction', ar: 'طمس PDF حقيقي غير قابل للنسخ' },
    description: {
      en: 'Rasterize PDF pages with PDF.js and burn permanent black redaction bars so hidden text is physically destroyed.',
      ar: 'تحويل صفحات PDF لبكسل وحرق أشرطة الطمس السوداء نهائياً لمنع استرجاع النصوص المخفية.',
    },
    samplePack: 'pdfs',
    nodes: [
      { id: 'pr1', typeId: 'input-files', position: { x: 40, y: 130 }, config: { filterExt: 'pdf' } },
      { id: 'pr2', typeId: 'pdf-pixel-redact', position: { x: 330, y: 130 }, config: { zone: 'header-footer', scale: 1.5 } },
      { id: 'pr3', typeId: 'crypto-hash', position: { x: 625, y: 130 }, config: { algorithm: 'SHA-256', mode: 'append-manifest' } },
      { id: 'pr4', typeId: 'output-export', position: { x: 915, y: 130 }, config: { bundleAsZip: false, zipName: 'redacted-pdfs.zip' } },
    ],
    edges: [
      { id: 'epr1-2', source: 'pr1', target: 'pr2' },
      { id: 'epr2-3', source: 'pr2', target: 'pr3' },
      { id: 'epr3-4', source: 'pr3', target: 'pr4' },
    ],
  },
  {
    version: 1,
    id: 'unzip-scrub-repack',
    tag: 'privacy',
    name: { en: 'Unzip → Scrub PII → Re-ZIP', ar: 'فك ZIP ← طمس الأسرار ← إعادة الحزم' },
    description: {
      en: 'Unpack a ZIP archive locally, scrub leaked emails/API keys from every document inside, and re-bundle cleanly.',
      ar: 'فك أرشيف ZIP محلياً، طمس الإيميلات ومفاتيح API من كل ملف بداخله، وإعادة حزمه بأمان.',
    },
    samplePack: 'zip',
    nodes: [
      { id: 'uz1', typeId: 'input-files', position: { x: 40, y: 130 }, config: { filterExt: 'zip' } },
      { id: 'uz2', typeId: 'archive-unzip', position: { x: 325, y: 130 }, config: { flattenPaths: true } },
      { id: 'uz3', typeId: 'pii-redact', position: { x: 615, y: 130 }, config: { mode: 'mask', redactEmails: true, redactPhones: true, redactSecrets: true, redactIps: true } },
      { id: 'uz4', typeId: 'output-export', position: { x: 905, y: 130 }, config: { bundleAsZip: true, zipName: 'sanitized-archive.zip' } },
    ],
    edges: [
      { id: 'euz1-2', source: 'uz1', target: 'uz2' },
      { id: 'euz2-3', source: 'uz2', target: 'uz3' },
      { id: 'euz3-4', source: 'uz3', target: 'uz4' },
    ],
  },
  {
    version: 1,
    id: 'audio-voice-cleaner',
    tag: 'media',
    name: { en: 'Audio Normalizer & WAV Prep', ar: 'تنظيف وموازنة الصوت (WAV)' },
    description: {
      en: 'Peak-normalize audio to -1 dBFS, downmix mono, resample for voice/AI, and preview waveform live.',
      ar: 'موازنة مستوى الصوت عند -1 dBFS والدمج الأحادي وإعادة التعيين مع معاينة الموجة الصوتية.',
    },
    samplePack: 'audio',
    nodes: [
      { id: 'a1', typeId: 'input-files', position: { x: 40, y: 120 }, config: { filterExt: '' } },
      { id: 'a2', typeId: 'audio-transform', position: { x: 330, y: 120 }, config: { trimStartSec: 0, trimEndSec: 0, normalize: true, mono: true, sampleRate: '22050' } },
      { id: 'a3', typeId: 'file-forensics', position: { x: 625, y: 120 }, config: { keepOriginals: true } },
      { id: 'a4', typeId: 'output-export', position: { x: 915, y: 120 }, config: { bundleAsZip: false, zipName: 'audio-ready.zip' } },
    ],
    edges: [
      { id: 'ea1-2', source: 'a1', target: 'a2' },
      { id: 'ea2-3', source: 'a2', target: 'a3' },
      { id: 'ea3-4', source: 'a3', target: 'a4' },
    ],
  },
  {
    version: 1,
    id: 'batch-qr-pack',
    tag: 'media',
    name: { en: 'Batch QR Code Pack', ar: 'توليد حزمة رموز QR' },
    description: {
      en: 'Turn a list of URLs into high-DPI QR PNG codes, add SHA-256 verification, and bundle into a ZIP.',
      ar: 'تحويل قائمة روابط إلى رموز QR عالية الدقة مع بصمة تحقق SHA-256 وحزمها في ZIP.',
    },
    samplePack: 'urls',
    nodes: [
      { id: 'q1', typeId: 'input-files', position: { x: 40, y: 120 }, config: { filterExt: '' } },
      { id: 'q2', typeId: 'qr-generate', position: { x: 325, y: 120 }, config: { format: 'png', splitLines: true, errorCorrection: 'M', fgColor: '#18191B', bgColor: '#FAF9F6' } },
      { id: 'q3', typeId: 'crypto-hash', position: { x: 615, y: 120 }, config: { algorithm: 'SHA-256', mode: 'append-manifest' } },
      { id: 'q4', typeId: 'output-export', position: { x: 905, y: 120 }, config: { bundleAsZip: true, zipName: 'qr-codes-pack.zip' } },
    ],
    edges: [
      { id: 'eq1-2', source: 'q1', target: 'q2' },
      { id: 'eq2-3', source: 'q2', target: 'q3' },
      { id: 'eq3-4', source: 'q3', target: 'q4' },
    ],
  },
  {
    version: 1,
    id: 'markdown-editorial-report',
    tag: 'media',
    name: { en: 'Markdown to Print-Ready HTML', ar: 'تحويل Markdown إلى تقرير HTML' },
    description: {
      en: 'Compile Markdown notes into a styled standalone HTML document with SHA-256 integrity checksum.',
      ar: 'تحويل ملاحظات Markdown إلى مستند HTML أنيق ومستقل مع بصمة تحقق SHA-256.',
    },
    samplePack: 'markdown',
    nodes: [
      { id: 'd1', typeId: 'input-files', position: { x: 40, y: 120 }, config: { filterExt: '' } },
      { id: 'd2', typeId: 'markdown-to-html', position: { x: 330, y: 120 }, config: { theme: 'swiss', documentTitle: 'Release Engineering Brief' } },
      { id: 'd3', typeId: 'crypto-hash', position: { x: 620, y: 120 }, config: { algorithm: 'SHA-256', mode: 'append-manifest' } },
      { id: 'd4', typeId: 'output-export', position: { x: 910, y: 120 }, config: { bundleAsZip: false, zipName: 'report.zip' } },
    ],
    edges: [
      { id: 'ed1-2', source: 'd1', target: 'd2' },
      { id: 'ed2-3', source: 'd2', target: 'd3' },
      { id: 'ed3-4', source: 'd3', target: 'd4' },
    ],
  },
];

export interface PortableRecipePayload {
  version: 1;
  title?: string;
  nodes: PipelineNodeRecord[];
  edges: PipelineEdgeRecord[];
}

export interface SavedLocalRecipe extends PortableRecipePayload {
  id: string;
  savedAt: string;
}

const STORAGE_KEY = 'byteloom_saved_recipes_v3';

export function loadSavedLocalRecipes(): SavedLocalRecipe[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('byteloom_saved_recipes_v2');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalRecipe(
  title: string,
  nodes: PipelineNodeRecord[],
  edges: PipelineEdgeRecord[]
): SavedLocalRecipe[] {
  const existing = loadSavedLocalRecipes();
  const entry: SavedLocalRecipe = {
    version: 1,
    id: `saved-${Date.now().toString(36)}`,
    title: title.trim() || 'Untitled Pipeline',
    savedAt: new Date().toISOString(),
    nodes: stripSensitiveConfigs(nodes),
    edges,
  };
  const next = [entry, ...existing].slice(0, 20);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function deleteSavedLocalRecipe(id: string): SavedLocalRecipe[] {
  const next = loadSavedLocalRecipes().filter((r) => r.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

function stripSensitiveConfigs(nodes: PipelineNodeRecord[]): PipelineNodeRecord[] {
  return nodes.map((n) => {
    const def = NODE_MAP[n.typeId];
    if (!def) return n;
    const cleanConfig = { ...n.config };
    for (const p of def.params) {
      if (p.sensitive) cleanConfig[p.key] = '';
    }
    return { ...n, config: cleanConfig };
  });
}

export function serializeRecipeToJson(
  nodes: PipelineNodeRecord[],
  edges: PipelineEdgeRecord[],
  title = 'Custom ByteLoom Recipe'
): string {
  const payload: PortableRecipePayload = {
    version: 1,
    title,
    nodes: stripSensitiveConfigs(nodes),
    edges,
  };
  return JSON.stringify(payload, null, 2);
}

export function encodeRecipeToHash(
  nodes: PipelineNodeRecord[],
  edges: PipelineEdgeRecord[],
  title?: string
): string {
  const json = serializeRecipeToJson(nodes, edges, title);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `#recipe=${b64}`;
}

export function decodeRecipeFromHash(hash: string): PortableRecipePayload | null {
  const presetMatch = hash.match(/preset=([a-z0-9-]+)/i);
  if (presetMatch) {
    const found = BUILTIN_RECIPES.find((r) => r.id === presetMatch[1]);
    if (found) {
      return { version: 1, title: found.name.en, nodes: found.nodes, edges: found.edges };
    }
  }

  const match = hash.match(/recipe=([A-Za-z0-9_-]+)/);
  if (!match) return null;
  try {
    let b64 = match[1].replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    return parsePortableRecipeJson(json);
  } catch {
    return null;
  }
}

export function parsePortableRecipeJson(json: string): PortableRecipePayload {
  const parsed = JSON.parse(json) as Partial<PortableRecipePayload>;
  if (!parsed || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
    throw new Error('Invalid ByteLoom recipe JSON structure.');
  }
  const validNodes: PipelineNodeRecord[] = parsed.nodes
    .filter((n) => n && typeof n.id === 'string' && n.typeId && Boolean(NODE_MAP[n.typeId]))
    .map((n) => ({
      id: n.id,
      typeId: n.typeId,
      position: { x: Number(n.position?.x) || 0, y: Number(n.position?.y) || 0 },
      config: { ...NODE_MAP[n.typeId].defaultConfig, ...(n.config || {}) },
      disabled: Boolean(n.disabled),
    }));

  const validIds = new Set(validNodes.map((n) => n.id));
  const validEdges: PipelineEdgeRecord[] = parsed.edges
    .filter((e) => e && validIds.has(e.source) && validIds.has(e.target))
    .map((e, idx) => ({
      id: e.id || `edge-${idx}`,
      source: e.source,
      sourceHandle: typeof e.sourceHandle === 'string' ? e.sourceHandle : undefined,
      target: e.target,
    }));

  if (validNodes.length === 0) {
    throw new Error('Recipe contains no supported ByteLoom nodes.');
  }

  return {
    version: 1,
    title: typeof parsed.title === 'string' ? parsed.title : 'Imported Recipe',
    nodes: validNodes,
    edges: validEdges,
  };
}
