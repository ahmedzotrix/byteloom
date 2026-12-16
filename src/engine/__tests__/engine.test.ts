import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { runPipeline, topologicalSort } from '../runner';
import {
  BUILTIN_RECIPES,
  decodeRecipeFromHash,
  encodeRecipeToHash,
  parsePortableRecipeJson,
  serializeRecipeToJson,
} from '../recipes';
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

describe('ByteLoom Engine — Real Client-Side Processors', () => {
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

  it('extracts specified PDF page ranges cleanly', async () => {
    const pdf = await makePdfArtifact('report.pdf', 'Tester', 5);
    const nodes: PipelineNodeRecord[] = [
      { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
      { id: 'ex', typeId: 'pdf-extract', position: { x: 1, y: 0 }, config: { pages: '1-2, 5' } },
    ];
    const result = await runPipeline(nodes, [{ id: 'e', source: 'in', target: 'ex' }], [pdf]);
    const extracted = await PDFDocument.load(result.finalArtifacts[0].bytes);
    expect(extracted.getPageCount()).toBe(3);
  });

  it('deduplicates CSV rows, scrubs PII/secrets, and converts to valid JSON', async () => {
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
  });

  it('performs full AES-256-GCM encrypt -> decrypt roundtrip and SHA-256 checksum + ZIP bundle', async () => {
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
      {
        id: 'enc',
        typeId: 'crypto-aes',
        position: { x: 1, y: 0 },
        config: { mode: 'encrypt', passphrase: 'strong-test-password' },
      },
      {
        id: 'dec',
        typeId: 'crypto-aes',
        position: { x: 2, y: 0 },
        config: { mode: 'decrypt', passphrase: 'strong-test-password' },
      },
      {
        id: 'hash',
        typeId: 'crypto-hash',
        position: { x: 3, y: 0 },
        config: { algorithm: 'SHA-256', mode: 'append-manifest' },
      },
      {
        id: 'ren',
        typeId: 'batch-rename',
        position: { x: 4, y: 0 },
        config: { pattern: '{index}_{name}.{ext}', caseTransform: 'lower' },
      },
      {
        id: 'zip',
        typeId: 'output-export',
        position: { x: 5, y: 0 },
        config: { bundleAsZip: true, zipName: 'bundle.zip' },
      },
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
    const unzipped = await JSZip.loadAsync(zipArtifact.bytes);
    const names = Object.keys(unzipped.files);
    expect(names).toContain('01_app.env');
    expect(names.some((n) => n.includes('checksums'))).toBe(true);
  });

  it('supports Base64 encode -> decode roundtrip and node bypass', async () => {
    const file: FileArtifact = {
      id: 't1',
      name: 'note.txt',
      mimeType: 'text/plain',
      bytes: enc.encode('Hello ByteLoom مرحبا'),
      originalSize: 28,
    };
    const nodes: PipelineNodeRecord[] = [
      { id: 'in', typeId: 'input-files', position: { x: 0, y: 0 }, config: {} },
      { id: 'e', typeId: 'text-encode', position: { x: 1, y: 0 }, config: { codec: 'base64', direction: 'encode' } },
      { id: 'bypass', typeId: 'text-regex', position: { x: 2, y: 0 }, config: { pattern: '.*', replacement: 'WIPED' }, disabled: true },
      { id: 'd', typeId: 'text-encode', position: { x: 3, y: 0 }, config: { codec: 'base64', direction: 'decode' } },
    ];
    const edges: PipelineEdgeRecord[] = [
      { id: '1', source: 'in', target: 'e' },
      { id: '2', source: 'e', target: 'bypass' },
      { id: '3', source: 'bypass', target: 'd' },
    ];
    const res = await runPipeline(nodes, edges, [file]);
    expect(res.reports.bypass.status).toBe('skipped');
    expect(dec.decode(res.finalArtifacts[0].bytes)).toBe('Hello ByteLoom مرحبا');
  });

  it('detects graph cycles and strips sensitive passphrases from shared URL recipes', () => {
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

    const vaultRecipe = BUILTIN_RECIPES.find((r) => r.id === 'cyberchef-secret-vault')!;
    const hash = encodeRecipeToHash(vaultRecipe.nodes, vaultRecipe.edges, 'Vault');
    const decoded = decodeRecipeFromHash(hash)!;
    expect(decoded.nodes).toHaveLength(vaultRecipe.nodes.length);
    const aesNode = decoded.nodes.find((n) => n.typeId === 'crypto-aes')!;
    expect(aesNode.config.passphrase).toBe('');

    const json = serializeRecipeToJson(vaultRecipe.nodes, vaultRecipe.edges, 'Vault');
    const reparsed = parsePortableRecipeJson(json);
    expect(reparsed.edges).toHaveLength(vaultRecipe.edges.length);
  });
});
