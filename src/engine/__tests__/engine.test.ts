import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { computeAutoLayout, runPipeline, topologicalSort, type PipelineCacheMap } from '../runner';
import {
  BUILTIN_RECIPES,
  decodeRecipeFromHash,
  encodeRecipeToHash,
  parsePortableRecipeJson,
  serializeRecipeToJson,
} from '../recipes';
import { decryptSelfDecryptHtml } from '../processors/studioV2Processors';
import { encodeWavPcm16 } from '../processors/mediaV2Processors';
import { encodeFramesToGif, removeBorderBackgroundRgba } from '../processors/visualV3Processors';
import type { FileArtifact, PipelineEdgeRecord, PipelineNodeRecord } from '../types';

const enc = new TextEncoder();
const dec = new TextDecoder();

async function makePdfArtifact(name: string, author: string, pages = 2): Promise<FileArtifact> {
  const doc = await PDFDocument.create();
  doc.setAuthor(author);
  doc.setCreator('SecretCreator');
  for (let i = 0; i < pages; i++) doc.addPage([400, 500]);
  const bytes = await doc.save();
  return { id: name, name, mimeType: 'application/pdf', bytes, originalSize: bytes.length };
}

describe('ByteLoom v3.0 Engine — 40 Local Client-Side Nodes', () => {
  it('merges PDFs, strips hidden metadata, stamps watermark, and keeps page count intact', async () => {
    const pdf1 = await makePdfArtifact('a.pdf', 'Alice Internal', 2);
    const pdf2 = await makePdfArtifact('b.pdf', 'Bob Finance', 1);

    const nodes: PipelineNodeRecord[] = [
      { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: { filterExt: 'pdf' } },
      { id: 'm', typeId: 'pdf-merge', position: { x: 1, y: 0 }, config: { outputName: 'combined.pdf' } },
      { id: 's', typeId: 'pdf-strip-meta', position: { x: 2, y: 0 }, config: { clearDates: true } },
      { id: 'w', typeId: 'pdf-watermark', position: { x: 3, y: 0 }, config: { text: 'CONFIDENTIAL', opacity: 25 } },
      { id: 'o', typeId: 'output-export', position: { x: 4, y: 0 }, config: { bundleAsZip: false } },
    ];
    const edges: PipelineEdgeRecord[] = [
      { id: 'e1', source: 'in', target: 'm' },
      { id: 'e2', source: 'm', target: 's' },
      { id: 'e3', source: 's', target: 'w' },
      { id: 'e4', source: 'w', target: 'o' },
    ];

    const result = await runPipeline(nodes, edges, [pdf1, pdf2]);
    expect(result.reports.o.status).toBe('done');
    const outPdf = result.finalArtifacts[0];
    const loaded = await PDFDocument.load(outPdf.bytes);
    expect(loaded.getPageCount()).toBe(3);
    expect(loaded.getAuthor() || '').toBe('');
  });

  it('extracts specified PDF page ranges and bursts PDF into single pages', async () => {
    const pdf = await makePdfArtifact('report.pdf', 'Tester', 4);
    const res = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'ex', typeId: 'pdf-extract', position: { x: 1, y: 0 }, config: { pages: '1-2, 4' } },
        { id: 'sp', typeId: 'pdf-split-pages', position: { x: 2, y: 0 }, config: { maxPages: 10 } },
      ],
      [
        { id: 'e1', source: 'in', target: 'ex' },
        { id: 'e2', source: 'ex', target: 'sp' },
      ],
      [pdf]
    );
    expect(res.finalArtifacts).toHaveLength(3);
    expect(res.finalArtifacts[0].name).toContain('_page_01.pdf');
  });

  it('routes a mixed batch simultaneously across 3 parallel branches via Smart File Router + Sticky Note', async () => {
    const pdf = await makePdfArtifact('brief.pdf', 'Internal Author', 1);
    const csv: FileArtifact = {
      id: 'c1',
      name: 'users.csv',
      mimeType: 'text/csv',
      bytes: enc.encode('email\nalice@example.com\n'),
      originalSize: 24,
    };
    const svg: FileArtifact = {
      id: 's1',
      name: 'logo.svg',
      mimeType: 'image/svg+xml',
      bytes: enc.encode('<svg><!-- comment --><rect width="10" height="10" /></svg>'),
      originalSize: 59,
    };

    const nodes: PipelineNodeRecord[] = [
      { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
      { id: 'rt', typeId: 'route-by-type', position: { x: 1, y: 0 }, config: {} },
      { id: 'b-img', typeId: 'svg-optimize-raster', position: { x: 2, y: 0 }, config: { mode: 'minify' } },
      { id: 'b-pdf', typeId: 'pdf-strip-meta', position: { x: 2, y: 1 }, config: { clearDates: true } },
      { id: 'b-data', typeId: 'pii-redact', position: { x: 2, y: 2 }, config: { mode: 'mask', redactEmails: true } },
      { id: 'note', typeId: 'note-card', position: { x: 0, y: 2 }, config: { title: 'Doc', body: 'Annotation' } },
      { id: 'out', typeId: 'output-export', position: { x: 3, y: 1 }, config: { bundleAsZip: false } },
    ];
    const edges: PipelineEdgeRecord[] = [
      { id: 'e0', source: 'in', target: 'rt' },
      { id: 'e1', source: 'rt', sourceHandle: 'images', target: 'b-img' },
      { id: 'e2', source: 'rt', sourceHandle: 'pdfs', target: 'b-pdf' },
      { id: 'e3', source: 'rt', sourceHandle: 'data', target: 'b-data' },
      { id: 'e4', source: 'b-img', target: 'out' },
      { id: 'e5', source: 'b-pdf', target: 'out' },
      { id: 'e6', source: 'b-data', target: 'out' },
    ];

    const res = await runPipeline(nodes, edges, [pdf, csv, svg]);
    expect(res.reports['b-img'].artifacts).toHaveLength(1);
    expect(dec.decode(res.reports['b-img'].artifacts[0].bytes)).not.toContain('comment');
    expect(res.reports['b-pdf'].artifacts).toHaveLength(1);
    expect(dec.decode(res.reports['b-data'].artifacts[0].bytes)).toContain('a***@example.com');
    expect(res.finalArtifacts).toHaveLength(3);
  });

  it('splits files via Conditional Filter Split (route-by-rule)', async () => {
    const small: FileArtifact = { id: '1', name: 'notes.txt', mimeType: 'text/plain', bytes: enc.encode('hi'), originalSize: 2 };
    const large: FileArtifact = { id: '2', name: 'invoice_2026.txt', mimeType: 'text/plain', bytes: new Uint8Array(5000), originalSize: 5000 };
    const res = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'rule', typeId: 'route-by-rule', position: { x: 1, y: 0 }, config: { ruleType: 'name-regex', pattern: '^invoice_' } },
      ],
      [{ id: 'e', source: 'in', target: 'rule' }],
      [small, large]
    );
    expect(res.reports.rule.portArtifacts?.match).toHaveLength(1);
    expect(res.reports.rule.portArtifacts?.match[0].name).toBe('invoice_2026.txt');
    expect(res.reports.rule.portArtifacts?.else).toHaveLength(1);
  });

  it('executes real SQLite-WASM GROUP BY SQL analytics directly over CSV files', async () => {
    const csvText = [
      'id,email,status,spend',
      '1,a@ex.com,active,120',
      '2,b@ex.com,active,80',
      '3,c@ex.com,pending,50',
      '4,a@ex.com,active,120',
    ].join('\n');
    const file: FileArtifact = { id: 'csv1', name: 'orders.csv', mimeType: 'text/csv', bytes: enc.encode(csvText), originalSize: csvText.length };

    const recipe = BUILTIN_RECIPES.find((r) => r.id === 'sqlite-csv-analytics')!;
    const res = await runPipeline(recipe.nodes, recipe.edges, [file]);
    expect(res.reports.sq4.status).toBe('done');
    const rows = JSON.parse(dec.decode(res.finalArtifacts[0].bytes)) as Array<{ status: string; accounts: number }>;
    expect(rows).toEqual([
      { status: 'active', accounts: 2 },
      { status: 'pending', accounts: 1 },
    ]);
  });

  it('unpacks ZIP archives locally, scrubs leaked secrets, and re-bundles cleanly', async () => {
    const z = new JSZip();
    z.file('nested/secret.log', 'token=sk_live_abcdefghijklmno email=boss@acme.io');
    const zipBytes = await z.generateAsync({ type: 'uint8array' });
    const zipFile: FileArtifact = { id: 'z1', name: 'raw.zip', mimeType: 'application/zip', bytes: zipBytes, originalSize: zipBytes.length };

    const recipe = BUILTIN_RECIPES.find((r) => r.id === 'unzip-scrub-repack')!;
    const res = await runPipeline(recipe.nodes, recipe.edges, [zipFile]);
    const outZip = res.finalArtifacts.find((a) => a.mimeType === 'application/zip')!;
    const loaded = await JSZip.loadAsync(outZip.bytes);
    const cleaned = await loaded.file('secret.log')!.async('string');
    expect(cleaned).not.toContain('abcdefghijklmno');
    expect(cleaned).toContain('b***@acme.io');
  });

  it('removes solid border background pixels cleanly and encodes multi-frame GIF89a animation', () => {
    // 10x10 RGBA image: white background (255,255,255) with a 4x4 dark red square in the center
    const w = 10;
    const h = 10;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const isCenter = x >= 3 && x <= 6 && y >= 3 && y <= 6;
        rgba[o] = isCenter ? 180 : 245;
        rgba[o + 1] = isCenter ? 30 : 244;
        rgba[o + 2] = isCenter ? 20 : 240;
        rgba[o + 3] = 255;
      }
    }
    const cutout = removeBorderBackgroundRgba(rgba, w, h, 30, 10);
    // Corner pixel should be transparent (alpha=0); center subject pixel should remain opaque (alpha=255)
    expect(cutout[3]).toBe(0);
    expect(cutout[(5 * w + 5) * 4 + 3]).toBe(255);

    const gifBytes = encodeFramesToGif([rgba, cutout], w, h, 2, true);
    const header = dec.decode(gifBytes.subarray(0, 6));
    expect(header).toBe('GIF89a');
  });

  it('hits smart upstream node cache on unchanged reruns and supports AbortController cancellation', async () => {
    const file: FileArtifact = { id: 'f1', name: 'a.txt', mimeType: 'text/plain', bytes: enc.encode('hello world'), originalSize: 11 };
    const nodes: PipelineNodeRecord[] = [
      { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
      { id: 'b64', typeId: 'text-encode', position: { x: 1, y: 0 }, config: { codec: 'base64', direction: 'encode' } },
      { id: 'hash', typeId: 'crypto-hash', position: { x: 2, y: 0 }, config: { algorithm: 'SHA-256', mode: 'append-manifest' } },
    ];
    const edges: PipelineEdgeRecord[] = [
      { id: '1', source: 'in', target: 'b64' },
      { id: '2', source: 'b64', target: 'hash' },
    ];

    const cache: PipelineCacheMap = new Map();
    const first = await runPipeline(nodes, edges, [file], { cache });
    expect(first.cacheHits).toBe(0);

    const second = await runPipeline(nodes, edges, [file], { cache });
    expect(second.cacheHits).toBe(3);
    expect(second.reports.b64.cached).toBe(true);

    const ctrl = new AbortController();
    ctrl.abort();
    await expect(runPipeline(nodes, edges, [file], { signal: ctrl.signal })).rejects.toThrow(/cancelled/i);
  });

  it('seals files into a standalone offline Self-Decrypting HTML Vault and verifies full decryption', async () => {
    const payloadText = 'TOP_SECRET_CONTRACT_2026=verified-roundtrip';
    const file: FileArtifact = { id: 'sec1', name: 'contract.txt', mimeType: 'text/plain', bytes: enc.encode(payloadText), originalSize: payloadText.length };
    const res = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'vault', typeId: 'self-decrypt-html', position: { x: 1, y: 0 }, config: { vaultTitle: 'Audit Vault', outputName: 'audit-vault.html', passphrase: 'ultra-secret-pass' } },
      ],
      [{ id: 'e1', source: 'in', target: 'vault' }],
      [file]
    );
    const htmlStr = dec.decode(res.finalArtifacts[0].bytes);
    expect(htmlStr).not.toContain('TOP_SECRET_CONTRACT_2026');
    const decrypted = await decryptSelfDecryptHtml(htmlStr, 'ultra-secret-pass');
    expect(dec.decode(decrypted[0].bytes)).toBe(payloadText);
    await expect(decryptSelfDecryptHtml(htmlStr, 'wrong-password')).rejects.toThrow();
  });

  it('performs full AES-256-GCM encrypt -> decrypt roundtrip, SHA-256 checksum, and ZIP bundle', async () => {
    const secretText = 'DATABASE_URL=postgres://local:secret@localhost:5432/app\n';
    const file: FileArtifact = { id: 'env1', name: 'app.env', mimeType: 'text/plain', bytes: enc.encode(secretText), originalSize: secretText.length };
    const res = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'enc', typeId: 'crypto-aes', position: { x: 1, y: 0 }, config: { mode: 'encrypt', passphrase: 'strong-test-password' } },
        { id: 'dec', typeId: 'crypto-aes', position: { x: 2, y: 0 }, config: { mode: 'decrypt', passphrase: 'strong-test-password' } },
        { id: 'hash', typeId: 'crypto-hash', position: { x: 3, y: 0 }, config: { algorithm: 'SHA-256', mode: 'append-manifest' } },
        { id: 'ren', typeId: 'batch-rename', position: { x: 4, y: 0 }, config: { pattern: '{index}_{name}.{ext}', caseTransform: 'lower' } },
        { id: 'zip', typeId: 'output-export', position: { x: 5, y: 0 }, config: { bundleAsZip: true, zipName: 'bundle.zip' } },
      ],
      [
        { id: 'e1', source: 'in', target: 'enc' },
        { id: 'e2', source: 'enc', target: 'dec' },
        { id: 'e3', source: 'dec', target: 'hash' },
        { id: 'e4', source: 'hash', target: 'ren' },
        { id: 'e5', source: 'ren', target: 'zip' },
      ],
      [file]
    );
    expect(dec.decode(res.reports.dec.artifacts[0].bytes)).toBe(secretText);
    expect(res.reports.zip.outputCount).toBe(1);
  });

  it('normalizes, downmixes mono, and resamples PCM WAV audio locally', async () => {
    const rate = 44100;
    const ch1 = new Float32Array(22050).map((_, i) => Math.sin((2 * Math.PI * 440 * i) / rate) * 0.2);
    const wavBytes = encodeWavPcm16([ch1, new Float32Array(ch1)], rate);
    const audioFile: FileArtifact = { id: 'aud1', name: 'voice.wav', mimeType: 'audio/wav', bytes: wavBytes, originalSize: wavBytes.length };
    const res = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'a', typeId: 'audio-transform', position: { x: 1, y: 0 }, config: { trimStartSec: 0, trimEndSec: 0.4, normalize: true, mono: true, sampleRate: '16000' } },
      ],
      [{ id: 'e', source: 'in', target: 'a' }],
      [audioFile]
    );
    expect(res.finalArtifacts[0].meta?.sampleRate).toBe(16000);
    expect(res.finalArtifacts[0].meta?.channels).toBe(1);
  });

  it('generates batch SVG QR codes and compiles Markdown to standalone HTML', async () => {
    const urlsFile: FileArtifact = { id: 'u1', name: 'links.txt', mimeType: 'text/plain', bytes: enc.encode('https://github.com/ahmedzotrix/byteloom\nhttps://example.org'), originalSize: 64 };
    const qrRes = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'q', typeId: 'qr-generate', position: { x: 1, y: 0 }, config: { format: 'svg', splitLines: true } },
      ],
      [{ id: 'e', source: 'in', target: 'q' }],
      [urlsFile]
    );
    expect(qrRes.finalArtifacts).toHaveLength(2);
    expect(dec.decode(qrRes.finalArtifacts[0].bytes)).toContain('<svg');

    const mdFile: FileArtifact = { id: 'm1', name: 'notes.md', mimeType: 'text/markdown', bytes: enc.encode('# Hello ByteLoom'), originalSize: 16 };
    const mdRes = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'md', typeId: 'markdown-to-html', position: { x: 1, y: 0 }, config: { theme: 'swiss' } },
      ],
      [{ id: 'e', source: 'in', target: 'md' }],
      [mdFile]
    );
    expect(dec.decode(mdRes.finalArtifacts[0].bytes)).toContain('<h1>Hello ByteLoom</h1>');
  });

  it('computes unified line diffs and detects spoofed file extensions in Magic-Byte Forensics', async () => {
    const f1: FileArtifact = { id: '1', name: 'v1.txt', mimeType: 'text/plain', bytes: enc.encode('line1\nold\nline3'), originalSize: 15 };
    const f2: FileArtifact = { id: '2', name: 'v2.txt', mimeType: 'text/plain', bytes: enc.encode('line1\nnew\nline3'), originalSize: 15 };
    const diffRes = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'd', typeId: 'diff-compare', position: { x: 1, y: 0 }, config: {} },
      ],
      [{ id: 'e', source: 'in', target: 'd' }],
      [f1, f2]
    );
    expect(dec.decode(diffRes.finalArtifacts[0].bytes)).toContain('+ new');

    const fakeJpg: FileArtifact = { id: 'spoof', name: 'invoice.jpg', mimeType: 'image/jpeg', bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]), originalSize: 8 };
    const forenRes = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'f', typeId: 'file-forensics', position: { x: 1, y: 0 }, config: { keepOriginals: false } },
      ],
      [{ id: 'e', source: 'in', target: 'f' }],
      [fakeJpg]
    );
    const report = JSON.parse(dec.decode(forenRes.finalArtifacts[0].bytes));
    expect(report.files[0].extensionMismatch).toBe(true);
  });

  it('detects cycles, strips passphrases from URL recipes, preserves sourceHandle, and computes RTL auto-layout', () => {
    expect(() =>
      topologicalSort(
        [
          { id: 'a', typeId: 'text-regex', position: { x: 0, y: 0 }, config: {} },
          { id: 'b', typeId: 'text-regex', position: { x: 1, y: 0 }, config: {} },
        ],
        [
          { id: '1', source: 'a', target: 'b' },
          { id: '2', source: 'b', target: 'a' },
        ]
      )
    ).toThrow(/Cycle/i);

    const routerRecipe = BUILTIN_RECIPES.find((r) => r.id === 'smart-folder-router')!;
    const json = serializeRecipeToJson(routerRecipe.nodes, routerRecipe.edges, 'Router');
    const reparsed = parsePortableRecipeJson(json);
    expect(reparsed.edges.some((e) => e.sourceHandle === 'images')).toBe(true);

    const vaultRecipe = BUILTIN_RECIPES.find((r) => r.id === 'self-decrypt-vault')!;
    const hash = encodeRecipeToHash(vaultRecipe.nodes, vaultRecipe.edges, 'Vault');
    const decoded = decodeRecipeFromHash(hash)!;
    expect(decoded.nodes.find((n) => n.typeId === 'self-decrypt-html')!.config.passphrase).toBe('');

    const ltrLaid = computeAutoLayout(vaultRecipe.nodes, vaultRecipe.edges, false);
    const rtlLaid = computeAutoLayout(vaultRecipe.nodes, vaultRecipe.edges, true);
    expect(ltrLaid[0].position.x).toBeLessThan(ltrLaid[ltrLaid.length - 1].position.x);
    expect(rtlLaid[0].position.x).toBeGreaterThan(rtlLaid[rtlLaid.length - 1].position.x);
  });
});
