import { NODE_MAP } from './registry';
import type { PipelineEdgeRecord, PipelineNodeRecord, RecipeSchema } from './types';

export const BUILTIN_RECIPES: RecipeSchema[] = [
  {
    version: 1,
    id: 'web-photo-prep',
    name: {
      en: 'Web Image Prep & EXIF Strip',
      ar: 'تجهيز صور الويب ومسح EXIF',
    },
    description: {
      en: 'Resize photos, strip GPS/EXIF via WebP compression, stamp brand watermark, rename, and bundle as ZIP.',
      ar: 'تصغير الصور، مسح بيانات EXIF والتحويل لـ WebP، إضافة علامة مائية، إعادة التسمية، وحزمها في ZIP.',
    },
    samplePack: 'images',
    nodes: [
      {
        id: 'n1',
        typeId: 'input-files',
        position: { x: 40, y: 120 },
        config: { filterExt: '' },
      },
      {
        id: 'n2',
        typeId: 'image-resize',
        position: { x: 310, y: 40 },
        config: { maxWidth: 960, maxHeight: 960, maintainAspect: true },
      },
      {
        id: 'n3',
        typeId: 'image-convert',
        position: { x: 580, y: 40 },
        config: { format: 'image/webp', quality: 80 },
      },
      {
        id: 'n4',
        typeId: 'image-watermark',
        position: { x: 310, y: 240 },
        config: { text: 'BYTELOOM LOCAL', position: 'bottom-end', opacity: 50, fontSize: 28 },
      },
      {
        id: 'n5',
        typeId: 'batch-rename',
        position: { x: 580, y: 240 },
        config: { pattern: '{name}_{index}.{ext}', caseTransform: 'slug' },
      },
      {
        id: 'n6',
        typeId: 'output-export',
        position: { x: 860, y: 140 },
        config: { bundleAsZip: true, zipName: 'web-ready-images.zip' },
      },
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
    id: 'pdf-confidential-pack',
    name: {
      en: 'PDF Confidential Pack',
      ar: 'تجهيز حزمة PDF سرية',
    },
    description: {
      en: 'Merge multiple PDFs, wipe hidden author & software metadata, stamp CONFIDENTIAL across every page, and export.',
      ar: 'دمج عدة ملفات PDF، مسح بيانات المؤلف والبرنامج المخفية، وختم كل صفحة بعلامة سرية.',
    },
    samplePack: 'pdfs',
    nodes: [
      {
        id: 'p1',
        typeId: 'input-files',
        position: { x: 40, y: 120 },
        config: { filterExt: 'pdf' },
      },
      {
        id: 'p2',
        typeId: 'pdf-merge',
        position: { x: 320, y: 120 },
        config: { outputName: 'q4-board-brief.pdf' },
      },
      {
        id: 'p3',
        typeId: 'pdf-strip-meta',
        position: { x: 600, y: 50 },
        config: { clearDates: true },
      },
      {
        id: 'p4',
        typeId: 'pdf-watermark',
        position: { x: 600, y: 230 },
        config: { text: 'CONFIDENTIAL', opacity: 22 },
      },
      {
        id: 'p5',
        typeId: 'output-export',
        position: { x: 890, y: 120 },
        config: { bundleAsZip: false, zipName: 'pdf-pack.zip' },
      },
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
    id: 'csv-pii-scrubber',
    name: {
      en: 'CSV Cleaner & PII Scrubber',
      ar: 'تنظيف CSV وطمس البيانات الحساسة',
    },
    description: {
      en: 'Remove duplicate rows, scrub emails, phones, cards, IPs & leaked API keys locally, and convert to clean JSON.',
      ar: 'إزالة التكرار، إخفاء الإيميلات والهواتف والبطاقات ومفاتيح API محلياً، والتحويل لـ JSON نظيف.',
    },
    samplePack: 'csv',
    nodes: [
      {
        id: 'c1',
        typeId: 'input-files',
        position: { x: 40, y: 120 },
        config: { filterExt: 'csv' },
      },
      {
        id: 'c2',
        typeId: 'data-dedupe-filter',
        position: { x: 320, y: 120 },
        config: { dedupeColumn: 'email', filterColumn: '', filterContains: '' },
      },
      {
        id: 'c3',
        typeId: 'pii-redact',
        position: { x: 600, y: 120 },
        config: {
          mode: 'mask',
          redactEmails: true,
          redactPhones: true,
          redactSecrets: true,
          redactIps: true,
        },
      },
      {
        id: 'c4',
        typeId: 'csv-to-json',
        position: { x: 880, y: 60 },
        config: { prettyPrint: true, dynamicTyping: true },
      },
      {
        id: 'c5',
        typeId: 'output-export',
        position: { x: 880, y: 240 },
        config: { bundleAsZip: false, zipName: 'sanitized-data.zip' },
      },
    ],
    edges: [
      { id: 'ec1-2', source: 'c1', target: 'c2' },
      { id: 'ec2-3', source: 'c2', target: 'c3' },
      { id: 'ec3-4', source: 'c3', target: 'c4' },
      { id: 'ec4-5', source: 'c4', target: 'c5' },
    ],
  },
  {
    version: 1,
    id: 'cyberchef-secret-vault',
    name: {
      en: 'AES-256 Vault & SHA Checksum',
      ar: 'خزنة AES-256 وبصمة SHA',
    },
    description: {
      en: 'Encrypt sensitive configs with PBKDF2 + WebCrypto AES-256-GCM, generate SHA-256 checksums, and zip.',
      ar: 'تشفير الملفات الحساسة بـ AES-256-GCM وتوليد بصمة SHA-256 للتحقق وحزم النتيجة.',
    },
    samplePack: 'secrets',
    nodes: [
      {
        id: 's1',
        typeId: 'input-files',
        position: { x: 40, y: 120 },
        config: { filterExt: '' },
      },
      {
        id: 's2',
        typeId: 'crypto-aes',
        position: { x: 320, y: 120 },
        config: { mode: 'encrypt', passphrase: 'demo-local-passphrase' },
      },
      {
        id: 's3',
        typeId: 'crypto-hash',
        position: { x: 610, y: 120 },
        config: { algorithm: 'SHA-256', mode: 'append-manifest' },
      },
      {
        id: 's4',
        typeId: 'output-export',
        position: { x: 900, y: 120 },
        config: { bundleAsZip: true, zipName: 'sealed-vault.zip' },
      },
    ],
    edges: [
      { id: 'es1-2', source: 's1', target: 's2' },
      { id: 'es2-3', source: 's2', target: 's3' },
      { id: 'es3-4', source: 's3', target: 's4' },
    ],
  },
  {
    version: 1,
    id: 'images-to-pdf-portfolio',
    name: {
      en: 'Images to Print-Ready PDF',
      ar: 'تحويل الصور إلى كتاب PDF',
    },
    description: {
      en: 'Apply monochrome studio tone, bind photos into an A4 multi-page PDF, and stamp a crisp header.',
      ar: 'تطبيق فلتر أبيض وأسود أنيق وجمع الصور في ملف PDF متعدد الصفحات بحجم A4.',
    },
    samplePack: 'images',
    nodes: [
      {
        id: 'm1',
        typeId: 'input-files',
        position: { x: 40, y: 120 },
        config: { filterExt: '' },
      },
      {
        id: 'm2',
        typeId: 'image-filter',
        position: { x: 320, y: 120 },
        config: { filter: 'grayscale', rotate: '0' },
      },
      {
        id: 'm3',
        typeId: 'images-to-pdf',
        position: { x: 610, y: 120 },
        config: { outputName: 'monochrome-lookbook.pdf', margin: 32 },
      },
      {
        id: 'm4',
        typeId: 'output-export',
        position: { x: 900, y: 120 },
        config: { bundleAsZip: false, zipName: 'portfolio.zip' },
      },
    ],
    edges: [
      { id: 'em1-2', source: 'm1', target: 'm2' },
      { id: 'em2-3', source: 'm2', target: 'm3' },
      { id: 'em3-4', source: 'm3', target: 'm4' },
    ],
  },
];

export interface PortableRecipePayload {
  version: 1;
  title?: string;
  nodes: PipelineNodeRecord[];
  edges: PipelineEdgeRecord[];
}

function stripSensitiveConfigs(nodes: PipelineNodeRecord[]): PipelineNodeRecord[] {
  return nodes.map((n) => {
    const def = NODE_MAP[n.typeId];
    if (!def) return n;
    const cleanConfig = { ...n.config };
    for (const p of def.params) {
      if (p.sensitive) {
        cleanConfig[p.key] = '';
      }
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
      position: {
        x: Number(n.position?.x) || 0,
        y: Number(n.position?.y) || 0,
      },
      config: { ...NODE_MAP[n.typeId].defaultConfig, ...(n.config || {}) },
      disabled: Boolean(n.disabled),
    }));

  const validIds = new Set(validNodes.map((n) => n.id));
  const validEdges: PipelineEdgeRecord[] = parsed.edges
    .filter((e) => e && validIds.has(e.source) && validIds.has(e.target))
    .map((e, idx) => ({
      id: e.id || `edge-${idx}`,
      source: e.source,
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
