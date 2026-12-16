import { PDFDocument } from 'pdf-lib';
import type { FileArtifact } from '../types';

const decoder = new TextDecoder('utf-8', { fatal: false });
const encoder = new TextEncoder();

export async function processPdfSplitPages(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const maxPages = Math.max(1, Math.min(100, Number(config.maxPages) || 25));
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let pageFiles = 0;

  for (const file of inputs) {
    const isPdf = file.mimeType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      out.push(file);
      warnings.push(`Skipped non-PDF: ${file.name}`);
      continue;
    }
    const src = await PDFDocument.load(file.bytes, { ignoreEncryption: true });
    const count = Math.min(src.getPageCount(), maxPages);
    const stem = file.name.replace(/\.pdf$/i, '');

    for (let i = 0; i < count; i++) {
      const dst = await PDFDocument.create();
      const [page] = await dst.copyPages(src, [i]);
      dst.addPage(page);
      const bytes = await dst.save();
      pageFiles += 1;
      out.push({
        id: `${file.id}-p${i + 1}`,
        name: `${stem}_page_${String(i + 1).padStart(2, '0')}.pdf`,
        mimeType: 'application/pdf',
        bytes,
        originalSize: Math.round(file.originalSize / Math.max(1, count)),
        meta: { pages: 1, pageNumber: i + 1 },
      });
    }
  }

  return {
    artifacts: out,
    warnings,
    summary: `Burst into ${pageFiles} single-page PDF${pageFiles === 1 ? '' : 's'}`,
  };
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[k] = sortKeysDeep((value as Record<string, unknown>)[k]);
    }
    return sorted;
  }
  return value;
}

function queryPath(data: unknown, pathSpec: string): unknown {
  const tokens = pathSpec
    .split('.')
    .map((s) => s.trim())
    .filter(Boolean);
  let current: unknown = data;
  for (const tok of tokens) {
    if (tok === '*' && Array.isArray(current)) {
      const rest = tokens.slice(tokens.indexOf(tok) + 1).join('.');
      return rest ? current.map((item) => queryPath(item, rest)) : current;
    }
    if (current && typeof current === 'object') {
      current = (current as Record<string, unknown>)[tok];
    } else {
      return undefined;
    }
  }
  return current;
}

export async function processJsonFormatQuery(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const mode = String(config.mode || 'pretty');
  const sortKeys = Boolean(config.sortKeys ?? true);
  const pathSpec = String(config.queryPath || '').trim();
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let formatted = 0;

  for (const file of inputs) {
    const isJson = file.name.toLowerCase().endsWith('.json') || file.mimeType.includes('json');
    if (!isJson) {
      out.push(file);
      warnings.push(`Skipped non-JSON: ${file.name}`);
      continue;
    }
    let parsed: unknown = JSON.parse(decoder.decode(file.bytes));
    if (pathSpec) parsed = queryPath(parsed, pathSpec);
    if (sortKeys) parsed = sortKeysDeep(parsed);

    const json = mode === 'minify' ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2);
    formatted += 1;
    out.push({
      ...file,
      bytes: encoder.encode(json),
      meta: { ...file.meta, jsonMode: mode, queried: pathSpec || 'root' },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Formatted ${formatted} JSON file${formatted === 1 ? '' : 's'} (${mode})`,
  };
}

export async function processDiffCompare(
  inputs: FileArtifact[]
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  if (inputs.length < 2) {
    return {
      artifacts: inputs,
      warnings: ['Diff Compare requires at least 2 text/JSON/CSV files.'],
      summary: 'Need ≥ 2 files',
    };
  }

  const aLines = decoder.decode(inputs[0].bytes).split(/\r?\n/);
  const bLines = decoder.decode(inputs[1].bytes).split(/\r?\n/);

  // Compact DP LCS line diff (capped safely for huge files)
  const m = Math.min(aLines.length, 400);
  const n = Math.min(bLines.length, 400);
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        aLines[i] === bLines[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const outLines: string[] = [
    `--- ${inputs[0].name}`,
    `+++ ${inputs[1].name}`,
  ];
  let additions = 0;
  let deletions = 0;
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (aLines[i] === bLines[j]) {
      outLines.push(`  ${aLines[i]}`);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      outLines.push(`- ${aLines[i]}`);
      deletions++;
      i++;
    } else {
      outLines.push(`+ ${bLines[j]}`);
      additions++;
      j++;
    }
  }
  while (i < m) {
    outLines.push(`- ${aLines[i++]}`);
    deletions++;
  }
  while (j < n) {
    outLines.push(`+ ${bLines[j++]}`);
    additions++;
  }

  const bytes = encoder.encode(`${outLines.join('\n')}\n`);
  return {
    artifacts: [
      {
        id: `diff-${Date.now()}`,
        name: 'comparison.diff',
        mimeType: 'text/x-diff',
        bytes,
        originalSize: inputs[0].bytes.length + inputs[1].bytes.length,
        meta: { additions, deletions, diffPreview: true },
      },
    ],
    warnings: [],
    summary: `+${additions} / −${deletions} lines changed`,
  };
}

function detectMagicType(bytes: Uint8Array): { signature: string; expectedExts: string[] } {
  const hex = Array.from(bytes.slice(0, 12))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (hex.startsWith('89504e470d0a1a0a')) return { signature: 'PNG Image', expectedExts: ['png'] };
  if (hex.startsWith('ffd8ff')) return { signature: 'JPEG Image', expectedExts: ['jpg', 'jpeg'] };
  if (hex.startsWith('52494646') && hex.slice(16, 24) === '57454250')
    return { signature: 'WebP Image', expectedExts: ['webp'] };
  if (hex.startsWith('52494646') && hex.slice(16, 24) === '57415645')
    return { signature: 'RIFF WAV Audio', expectedExts: ['wav'] };
  if (hex.startsWith('25504446')) return { signature: 'PDF Document', expectedExts: ['pdf'] };
  if (hex.startsWith('504b0304')) return { signature: 'ZIP / Office Archive', expectedExts: ['zip', 'docx', 'xlsx', 'apk', 'vsix'] };
  if (hex.startsWith('1f8b')) return { signature: 'GZIP Archive', expectedExts: ['gz', 'tgz'] };
  if (hex.startsWith('494433') || hex.startsWith('fffb')) return { signature: 'MP3 Audio', expectedExts: ['mp3'] };

  // Check if printable UTF-8 text
  let nonText = 0;
  const sample = bytes.slice(0, 512);
  for (const b of sample) {
    if (b === 0) {
      nonText++;
    }
  }
  if (nonText === 0) {
    return {
      signature: 'UTF-8 Plain / Structured Text',
      expectedExts: ['txt', 'csv', 'json', 'md', 'html', 'svg', 'xml', 'env', 'diff', 'log', 'blenc', 'js', 'ts'],
    };
  }
  return { signature: 'Unknown Binary', expectedExts: [] };
}

function shannonEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  const freq = new Array<number>(256).fill(0);
  for (let i = 0; i < bytes.length; i++) freq[bytes[i]]++;
  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    if (freq[i] === 0) continue;
    const p = freq[i] / bytes.length;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(3));
}

export async function processFileForensics(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const keepOriginals = Boolean(config.keepOriginals ?? true);
  const warnings: string[] = [];
  const entries = [];

  for (const file of inputs) {
    const magic = detectMagicType(file.bytes);
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const spoofed =
      magic.expectedExts.length > 0 && ext.length > 0 && !magic.expectedExts.includes(ext);
    if (spoofed) {
      warnings.push(`Extension mismatch: ${file.name} looks like ${magic.signature}`);
    }
    const entropy = shannonEntropy(file.bytes);
    const hashBuf = await globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(file.bytes));
    const sha256 = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    entries.push({
      file: file.name,
      bytes: file.bytes.length,
      declaredMime: file.mimeType,
      detectedMagic: magic.signature,
      extensionMismatch: spoofed,
      shannonEntropyBitsPerByte: entropy,
      entropyAssessment:
        entropy > 7.4 ? 'High (encrypted or compressed)' : entropy > 5.0 ? 'Medium (binary/structured)' : 'Low (plaintext/source)',
      sha256,
    });
  }

  const reportBytes = encoder.encode(JSON.stringify({ inspectedAt: new Date().toISOString(), files: entries }, null, 2));
  const reportFile: FileArtifact = {
    id: `forensics-${Date.now()}`,
    name: 'FORENSICS_REPORT.json',
    mimeType: 'application/json',
    bytes: reportBytes,
    originalSize: reportBytes.length,
    meta: { inspectedCount: entries.length },
  };

  return {
    artifacts: keepOriginals ? [reportFile, ...inputs] : [reportFile],
    warnings,
    summary: `Inspected ${entries.length} file${entries.length === 1 ? '' : 's'} (magic bytes + entropy)`,
  };
}
