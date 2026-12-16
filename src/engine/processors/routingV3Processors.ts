import JSZip from 'jszip';
import type { FileArtifact, ProcessorOutput } from '../types';

const decoder = new TextDecoder('utf-8', { fatal: false });
const encoder = new TextEncoder();

function guessMimeFromExt(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    pdf: 'application/pdf',
    csv: 'text/csv',
    json: 'application/json',
    md: 'text/markdown',
    txt: 'text/plain',
    html: 'text/html',
    wav: 'audio/wav',
    mp3: 'audio/mpeg',
    mp4: 'video/mp4',
    webm: 'video/webm',
    zip: 'application/zip',
  };
  return map[ext] || 'application/octet-stream';
}

export async function processRouteByType(inputs: FileArtifact[]): Promise<ProcessorOutput> {
  const images: FileArtifact[] = [];
  const pdfs: FileArtifact[] = [];
  const data: FileArtifact[] = [];
  const other: FileArtifact[] = [];

  for (const file of inputs) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (file.mimeType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) {
      images.push(file);
    } else if (file.mimeType === 'application/pdf' || ext === 'pdf') {
      pdfs.push(file);
    } else if (
      file.mimeType.startsWith('text/') ||
      file.mimeType.includes('json') ||
      file.mimeType.includes('csv') ||
      ['csv', 'json', 'txt', 'md', 'log', 'env', 'xml', 'yaml', 'yml'].includes(ext)
    ) {
      data.push(file);
    } else {
      other.push(file);
    }
  }

  return {
    artifacts: inputs,
    portArtifacts: { images, pdfs, data, other },
    warnings: [],
    summary: `IMG:${images.length} · PDF:${pdfs.length} · DATA:${data.length} · OTHER:${other.length}`,
  };
}

export async function processRouteByRule(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<ProcessorOutput> {
  const ruleType = String(config.ruleType || 'name-regex');
  const pattern = String(config.pattern || '');
  const sizeKb = Math.max(0, Number(config.sizeKb) || 100);

  const match: FileArtifact[] = [];
  const rest: FileArtifact[] = [];
  const regex = ruleType === 'name-regex' && pattern ? new RegExp(pattern, 'i') : null;

  for (const file of inputs) {
    let ok = false;
    if (ruleType === 'name-regex') {
      ok = regex ? regex.test(file.name) : true;
    } else if (ruleType === 'size-gt') {
      ok = file.bytes.length > sizeKb * 1024;
    } else if (ruleType === 'size-lt') {
      ok = file.bytes.length < sizeKb * 1024;
    } else if (ruleType === 'mime-contains') {
      ok = file.mimeType.toLowerCase().includes(pattern.toLowerCase());
    }
    if (ok) match.push(file);
    else rest.push(file);
  }

  return {
    artifacts: inputs,
    portArtifacts: { match, else: rest },
    warnings: [],
    summary: `Match: ${match.length} · Else: ${rest.length}`,
  };
}

export async function processArchiveUnzip(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<ProcessorOutput> {
  const flattenPaths = Boolean(config.flattenPaths ?? true);
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let extractedCount = 0;

  for (const file of inputs) {
    const isZip = file.mimeType === 'application/zip' || file.name.toLowerCase().endsWith('.zip');
    if (!isZip) {
      out.push(file);
      warnings.push(`Passed through non-ZIP: ${file.name}`);
      continue;
    }

    const zip = await JSZip.loadAsync(file.bytes);
    const entries = Object.values(zip.files).filter((entry) => !entry.dir && !entry.name.startsWith('__MACOSX/'));

    for (const entry of entries) {
      const bytes = await entry.async('uint8array');
      const finalName = flattenPaths ? entry.name.split('/').pop() || entry.name : entry.name;
      extractedCount += 1;
      out.push({
        id: `unzip-${Date.now()}-${extractedCount}-${finalName}`,
        name: finalName,
        mimeType: guessMimeFromExt(finalName),
        bytes,
        originalSize: bytes.length,
        meta: { extractedFrom: file.name },
      });
    }
  }

  return {
    artifacts: out,
    warnings,
    summary: `Unpacked ${extractedCount} file${extractedCount === 1 ? '' : 's'} from ZIP`,
  };
}

export async function processSvgOptimizeRaster(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<ProcessorOutput> {
  const mode = String(config.mode || 'minify');
  const scale = Math.max(1, Math.min(4, Number(config.scale) || 2));
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let processed = 0;

  for (const file of inputs) {
    const isSvg = file.mimeType.includes('svg') || file.name.toLowerCase().endsWith('.svg');
    if (!isSvg) {
      out.push(file);
      warnings.push(`Skipped non-SVG: ${file.name}`);
      continue;
    }

    const rawSvg = decoder.decode(file.bytes);
    const minified = rawSvg
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/>\s+</g, '><')
      .trim();

    if (mode === 'minify' || typeof document === 'undefined') {
      const bytes = encoder.encode(minified);
      processed += 1;
      out.push({
        ...file,
        mimeType: 'image/svg+xml',
        bytes,
        meta: { ...file.meta, minifiedSvg: true },
      });
      continue;
    }

    // Rasterize SVG to crisp high-DPI PNG via browser canvas
    const url = URL.createObjectURL(new Blob([minified], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Unable to rasterize SVG ${file.name}`));
        el.src = url;
      });
      const w = Math.max(64, Math.round((img.naturalWidth || 512) * scale));
      const h = Math.max(64, Math.round((img.naturalHeight || 512) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(img, 0, 0, w, h);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png')
      );
      const bytes = new Uint8Array(await blob.arrayBuffer());
      processed += 1;
      out.push({
        ...file,
        name: file.name.replace(/\.svg$/i, '.png'),
        mimeType: 'image/png',
        bytes,
        meta: { ...file.meta, width: w, height: h, rasterScale: `${scale}x` },
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return {
    artifacts: out,
    warnings,
    summary:
      mode === 'minify'
        ? `Minified ${processed} SVG${processed === 1 ? '' : 's'}`
        : `Rasterized ${processed} SVG → ${scale}× PNG`,
  };
}
