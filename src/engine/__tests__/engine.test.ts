import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { computeAutoLayout, runPipeline, topologicalSort } from '../runner';
import {
  BUILTIN_RECIPES,
  decodeRecipeFromHash,
  encodeRecipeToHash,
  parsePortableRecipeJson,
  serializeRecipeToJson,
} from '../recipes';
import { decryptSelfDecryptHtml } from '../processors/studioV2Processors';
import { encodeWavPcm16 } from '../processors/mediaV2Processors';
import type { FileArtifact, PipelineEdgeRecord, PipelineNodeRecord } from '../types';

const enc = new TextEncoder();
const dec = new TextDecoder();

async function makePdfArtifact(name: string, author: string, pages = 2): Promise<FileArtifact> {
  const doc = await PDFDocument.create();
  doc.setAuthor(author);
  doc.setCreator('SecretCreator');
  for (let i = 0; i < pages; i++) {
    doc.addPage([400, 500]);
  }
  const bytes = await doc.save();
  return {
    id: name,
    name,
    mimeType: 'application/pdf',
    bytes,
    originalSize: bytes.length,
  };
}

describe('ByteLoom v2.0 Engine — 30 Local Client-Side Nodes', () => {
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
    expect(result.finalArtifacts).toHaveLength(1);
    const outPdf = result.finalArtifacts[0];
    expect(outPdf.name).toBe('combined.pdf');

    const loaded = await PDFDocument.load(outPdf.bytes);
    expect(loaded.getPageCount()).toBe(3);
    expect(loaded.getAuthor() || '').toBe('');
    expect(loaded.getCreator() || '').toBe('');
  });

  it('extracts specified PDF page ranges and bursts PDF into single pages', async () => {
    const pdf = await makePdfArtifact('report.pdf', 'Tester', 4);
    const extractNodes: PipelineNodeRecord[] = [
      { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
      { id: 'ex', typeId: 'pdf-extract', position: { x: 1, y: 0 }, config: { pages: '1-2, 4' } },
      { id: 'sp', typeId: 'pdf-split-pages', position: { x: 2, y: 0 }, config: { maxPages: 10 } },
    ];
    const res = await runPipeline(
      extractNodes,
      [
        { id: 'e1', source: 'in', target: 'ex' },
        { id: 'e2', source: 'ex', target: 'sp' },
      ],
      [pdf]
    );
    expect(res.finalArtifacts).toHaveLength(3);
    expect(res.finalArtifacts[0].name).toContain('_page_01.pdf');
  });

  it('deduplicates CSV, scrubs PII/secrets, converts to JSON, and sorts/queries JSON', async () => {
    const csvText = [
      'name,email,phone,token,ip',
      'Nadia,nadia@example.com,+1-415-555-0192,sk_live_1234567890abcd,192.168.1.44',
      'Nadia Dup,nadia@example.com,+1-415-555-0192,sk_live_1234567890abcd,192.168.1.44',
      'Omar,omar@acme.io,+1-212-555-0147,none,10.0.0.5',
    ].join('\n');
    const file: FileArtifact = {
      id: 'csv1',
      name: 'users.csv',
      mimeType: 'text/csv',
      bytes: enc.encode(csvText),
      originalSize: csvText.length,
    };

    const recipe = BUILTIN_RECIPES.find((r) => r.id === 'csv-pii-scrubber')!;
    const result = await runPipeline(recipe.nodes, recipe.edges, [file]);

    const jsonArtifact = result.finalArtifacts[0];
    expect(jsonArtifact.name).toBe('users.json');
    const parsed = JSON.parse(dec.decode(jsonArtifact.bytes)) as Array<Record<string, string>>;
    expect(parsed).toHaveLength(2);
    expect(parsed[0].email).toBe('n***@example.com');
    expect(parsed[0].token).not.toContain('1234567890');
    expect(parsed[0].ip).toBe('192.168.x.x');
    expect(Object.keys(parsed[0])).toEqual(['email', 'ip', 'name', 'phone', 'token']);
  });

  it('seals files into a standalone offline Self-Decrypting HTML Vault and verifies full decryption', async () => {
    const payloadText = 'TOP_SECRET_CONTRACT_2026=verified-roundtrip';
    const file: FileArtifact = {
      id: 'sec1',
      name: 'contract.txt',
      mimeType: 'text/plain',
      bytes: enc.encode(payloadText),
      originalSize: payloadText.length,
    };

    const nodes: PipelineNodeRecord[] = [
      { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
      {
        id: 'vault',
        typeId: 'self-decrypt-html',
        position: { x: 1, y: 0 },
        config: { vaultTitle: 'Audit Vault', outputName: 'audit-vault.html', passphrase: 'ultra-secret-pass' },
      },
    ];
    const res = await runPipeline(nodes, [{ id: 'e1', source: 'in', target: 'vault' }], [file]);
    expect(res.finalArtifacts).toHaveLength(1);
    const htmlFile = res.finalArtifacts[0];
    expect(htmlFile.name).toBe('audit-vault.html');
    expect(htmlFile.mimeType).toBe('text/html');

    const htmlStr = dec.decode(htmlFile.bytes);
    expect(htmlStr).not.toContain('TOP_SECRET_CONTRACT_2026');
    expect(htmlStr).toContain('byteloom-vault-data');

    const decrypted = await decryptSelfDecryptHtml(htmlStr, 'ultra-secret-pass');
    expect(decrypted).toHaveLength(1);
    expect(decrypted[0].name).toBe('contract.txt');
    expect(dec.decode(decrypted[0].bytes)).toBe(payloadText);

    await expect(decryptSelfDecryptHtml(htmlStr, 'wrong-password')).rejects.toThrow();
  });

  it('performs full AES-256-GCM encrypt -> decrypt roundtrip, SHA-256 checksum, and ZIP bundle', async () => {
    const secretText = 'DATABASE_URL=postgres://local:secret@localhost:5432/app\n';
    const file: FileArtifact = {
      id: 'env1',
      name: 'app.env',
      mimeType: 'text/plain',
      bytes: enc.encode(secretText),
      originalSize: secretText.length,
    };

    const nodes: PipelineNodeRecord[] = [
      { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
      { id: 'enc', typeId: 'crypto-aes', position: { x: 1, y: 0 }, config: { mode: 'encrypt', passphrase: 'strong-test-password' } },
      { id: 'dec', typeId: 'crypto-aes', position: { x: 2, y: 0 }, config: { mode: 'decrypt', passphrase: 'strong-test-password' } },
      { id: 'hash', typeId: 'crypto-hash', position: { x: 3, y: 0 }, config: { algorithm: 'SHA-256', mode: 'append-manifest' } },
      { id: 'ren', typeId: 'batch-rename', position: { x: 4, y: 0 }, config: { pattern: '{index}_{name}.{ext}', caseTransform: 'lower' } },
      { id: 'zip', typeId: 'output-export', position: { x: 5, y: 0 }, config: { bundleAsZip: true, zipName: 'bundle.zip' } },
    ];
    const edges: PipelineEdgeRecord[] = [
      { id: 'e1', source: 'in', target: 'enc' },
      { id: 'e2', source: 'enc', target: 'dec' },
      { id: 'e3', source: 'dec', target: 'hash' },
      { id: 'e4', source: 'hash', target: 'ren' },
      { id: 'e5', source: 'ren', target: 'zip' },
    ];

    const res = await runPipeline(nodes, edges, [file]);
    expect(res.reports.dec.artifacts[0].name).toBe('app.env');
    expect(dec.decode(res.reports.dec.artifacts[0].bytes)).toBe(secretText);

    const zipArtifact = res.finalArtifacts.find((a) => a.mimeType === 'application/zip')!;
    expect(zipArtifact).toBeDefined();
    expect(res.reports.zip.outputCount).toBe(1);
    const unzipped = await JSZip.loadAsync(zipArtifact.bytes);
    expect(Object.keys(unzipped.files)).toContain('01_app.env');
  });

  it('normalizes, downmixes mono, and resamples PCM WAV audio locally', async () => {
    const rate = 44100;
    const frames = 22050; // 0.5s
    const ch1 = new Float32Array(frames).map((_, i) => Math.sin((2 * Math.PI * 440 * i) / rate) * 0.2);
    const ch2 = new Float32Array(ch1);
    const wavBytes = encodeWavPcm16([ch1, ch2], rate);
    const audioFile: FileArtifact = {
      id: 'aud1',
      name: 'voice.wav',
      mimeType: 'audio/wav',
      bytes: wavBytes,
      originalSize: wavBytes.length,
    };

    const nodes: PipelineNodeRecord[] = [
      { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
      { id: 'a', typeId: 'audio-transform', position: { x: 1, y: 0 }, config: { trimStartSec: 0, trimEndSec: 0.4, normalize: true, mono: true, sampleRate: '16000' } },
    ];
    const res = await runPipeline(nodes, [{ id: 'e', source: 'in', target: 'a' }], [audioFile]);
    const out = res.finalArtifacts[0];
    expect(out.mimeType).toBe('audio/wav');
    expect(out.meta?.channels).toBe(1);
    expect(out.meta?.sampleRate).toBe(16000);
    expect(out.bytes.length).toBeLessThan(audioFile.bytes.length);
  });

  it('generates batch SVG QR codes and compiles Markdown to standalone HTML', async () => {
    const urlsFile: FileArtifact = {
      id: 'u1',
      name: 'links.txt',
      mimeType: 'text/plain',
      bytes: enc.encode('https://github.com/zotrixhexawi-sudo/byteloom\nhttps://example.org'),
      originalSize: 64,
    };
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

    const mdFile: FileArtifact = {
      id: 'm1',
      name: 'notes.md',
      mimeType: 'text/markdown',
      bytes: enc.encode('# Hello ByteLoom\n\n- **Local**\n- Fast'),
      originalSize: 38,
    };
    const mdRes = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'md', typeId: 'markdown-to-html', position: { x: 1, y: 0 }, config: { theme: 'swiss' } },
      ],
      [{ id: 'e', source: 'in', target: 'md' }],
      [mdFile]
    );
    expect(mdRes.finalArtifacts[0].name).toBe('notes.html');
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
    const diffText = dec.decode(diffRes.finalArtifacts[0].bytes);
    expect(diffText).toContain('- old');
    expect(diffText).toContain('+ new');

    // Spoofed extension: PDF magic bytes disguised as .jpg
    const fakeJpg: FileArtifact = {
      id: 'spoof',
      name: 'invoice.jpg',
      mimeType: 'image/jpeg',
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]),
      originalSize: 8,
    };
    const forenRes = await runPipeline(
      [
        { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
        { id: 'f', typeId: 'file-forensics', position: { x: 1, y: 0 }, config: { keepOriginals: false } },
      ],
      [{ id: 'e', source: 'in', target: 'f' }],
      [fakeJpg]
    );
    const report = JSON.parse(dec.decode(forenRes.finalArtifacts[0].bytes));
    expect(report.files[0].detectedMagic).toBe('PDF Document');
    expect(report.files[0].extensionMismatch).toBe(true);
    expect(forenRes.reports.f.warnings.length).toBeGreaterThan(0);
  });

  it('detects cycles, strips passphrases from URL recipes, resolves #preset deep links, and computes RTL auto-layout', () => {
    const cycleNodes: PipelineNodeRecord[] = [
      { id: 'a', typeId: 'text-regex', position: { x: 0, y: 0 }, config: {} },
      { id: 'b', typeId: 'text-regex', position: { x: 1, y: 0 }, config: {} },
    ];
    expect(() =>
      topologicalSort(cycleNodes, [
        { id: '1', source: 'a', target: 'b' },
        { id: '2', source: 'b', target: 'a' },
      ])
    ).toThrow(/Cycle/i);

    const vaultRecipe = BUILTIN_RECIPES.find((r) => r.id === 'self-decrypt-vault')!;
    const hash = encodeRecipeToHash(vaultRecipe.nodes, vaultRecipe.edges, 'Vault');
    const decoded = decodeRecipeFromHash(hash)!;
    const vaultNode = decoded.nodes.find((n) => n.typeId === 'self-decrypt-html')!;
    expect(vaultNode.config.passphrase).toBe('');

    const preset = decodeRecipeFromHash('#preset=self-decrypt-vault')!;
    expect(preset.nodes.length).toBe(vaultRecipe.nodes.length);

    const json = serializeRecipeToJson(vaultRecipe.nodes, vaultRecipe.edges, 'Vault');
    expect(parsePortableRecipeJson(json).edges).toHaveLength(vaultRecipe.edges.length);

    const ltrLaid = computeAutoLayout(vaultRecipe.nodes, vaultRecipe.edges, false);
    const rtlLaid = computeAutoLayout(vaultRecipe.nodes, vaultRecipe.edges, true);
    expect(ltrLaid[0].position.x).toBeLessThan(ltrLaid[ltrLaid.length - 1].position.x);
    expect(rtlLaid[0].position.x).toBeGreaterThan(rtlLaid[rtlLaid.length - 1].position.x);
  });
});
