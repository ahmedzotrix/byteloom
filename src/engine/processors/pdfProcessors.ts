import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import type { FileArtifact } from '../types';

function isPdf(file: FileArtifact): boolean {
  return file.mimeType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

function parsePageIndices(spec: string, totalPages: number): number[] {
  const result = new Set<number>();
  const parts = spec
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [aRaw, bRaw] = part.split('-').map((n) => parseInt(n.trim(), 10));
      if (!Number.isNaN(aRaw) && !Number.isNaN(bRaw)) {
        const start = Math.max(1, Math.min(aRaw, bRaw));
        const end = Math.min(totalPages, Math.max(aRaw, bRaw));
        for (let p = start; p <= end; p++) result.add(p - 1);
      }
    } else {
      const page = parseInt(part, 10);
      if (!Number.isNaN(page) && page >= 1 && page <= totalPages) {
        result.add(page - 1);
      }
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

export async function processPdfMerge(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const pdfs = inputs.filter(isPdf);
  const others = inputs.filter((f) => !isPdf(f));
  const warnings = others.map((f) => `Passed through non-PDF: ${f.name}`);

  if (pdfs.length === 0) {
    return { artifacts: inputs, warnings: ['No PDF files received to merge'], summary: '0 PDFs' };
  }

  const merged = await PDFDocument.create();
  let totalPages = 0;

  for (const file of pdfs) {
    const doc = await PDFDocument.load(file.bytes, { ignoreEncryption: true });
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    for (const p of copied) {
      merged.addPage(p);
      totalPages += 1;
    }
  }

  const bytes = await merged.save();
  const outputName = String(config.outputName || 'merged-document.pdf').trim() || 'merged-document.pdf';
  const finalName = outputName.toLowerCase().endsWith('.pdf') ? outputName : `${outputName}.pdf`;
  const origTotal = pdfs.reduce((s, f) => s + f.originalSize, 0);

  return {
    artifacts: [
      {
        id: `merged-${Date.now()}`,
        name: finalName,
        mimeType: 'application/pdf',
        bytes,
        originalSize: origTotal,
        meta: { pages: totalPages, mergedFrom: pdfs.length },
      },
      ...others,
    ],
    warnings,
    summary: `Merged ${pdfs.length} PDFs → ${totalPages} pages`,
  };
}

export async function processPdfExtract(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const spec = String(config.pages || '1');
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let extractedTotal = 0;

  for (const file of inputs) {
    if (!isPdf(file)) {
      out.push(file);
      warnings.push(`Skipped non-PDF: ${file.name}`);
      continue;
    }
    const src = await PDFDocument.load(file.bytes, { ignoreEncryption: true });
    const indices = parsePageIndices(spec, src.getPageCount());
    if (indices.length === 0) {
      warnings.push(`No valid pages matched "${spec}" in ${file.name}`);
      out.push(file);
      continue;
    }
    const dst = await PDFDocument.create();
    const copied = await dst.copyPages(src, indices);
    for (const p of copied) dst.addPage(p);
    const bytes = await dst.save();
    extractedTotal += indices.length;
    out.push({
      ...file,
      name: file.name.replace(/\.pdf$/i, '') + `_p${spec.replace(/[^0-9a-zA-Z-]/g, '_')}.pdf`,
      bytes,
      meta: { ...file.meta, pages: indices.length },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Extracted ${extractedTotal} page${extractedTotal === 1 ? '' : 's'} (${spec})`,
  };
}

export async function processPdfStripMeta(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const clearDates = Boolean(config.clearDates ?? true);
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let stripped = 0;

  for (const file of inputs) {
    if (!isPdf(file)) {
      out.push(file);
      warnings.push(`Skipped non-PDF: ${file.name}`);
      continue;
    }
    const doc = await PDFDocument.load(file.bytes, { ignoreEncryption: true });
    const prevAuthor = doc.getAuthor() || '';
    const prevCreator = doc.getCreator() || '';
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setProducer('');
    doc.setCreator('');
    if (clearDates) {
      const epoch = new Date(0);
      doc.setCreationDate(epoch);
      doc.setModificationDate(epoch);
    }
    const bytes = await doc.save();
    stripped += 1;
    out.push({
      ...file,
      bytes,
      meta: {
        ...file.meta,
        pages: doc.getPageCount(),
        metadataStripped: true,
        removedHeaders: [prevAuthor, prevCreator].filter(Boolean).join(', ') || 'Cleaned',
      },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Stripped metadata from ${stripped} PDF${stripped === 1 ? '' : 's'}`,
  };
}

export async function processPdfWatermark(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const rawText = String(config.text || 'CONFIDENTIAL').trim();
  const safeText = rawText.replace(/[^\x20-\x7E]/g, '') || 'CONFIDENTIAL';
  const opacity = Math.max(0.05, Math.min(0.85, (Number(config.opacity) || 22) / 100));
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let pageCountTotal = 0;

  if (safeText !== rawText && rawText.length > 0) {
    warnings.push('PDF standard stamp font uses ASCII characters; non-ASCII symbols were normalized.');
  }

  for (const file of inputs) {
    if (!isPdf(file)) {
      out.push(file);
      warnings.push(`Skipped non-PDF: ${file.name}`);
      continue;
    }
    const doc = await PDFDocument.load(file.bytes, { ignoreEncryption: true });
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const pages = doc.getPages();

    for (const page of pages) {
      const { width, height } = page.getSize();
      const size = Math.max(24, Math.min(58, width / Math.max(8, safeText.length * 0.85)));
      const textWidth = font.widthOfTextAtSize(safeText, size);
      page.drawText(safeText, {
        x: width / 2 - textWidth * 0.36,
        y: height / 2 - size * 0.4,
        size,
        font,
        color: rgb(0.83, 0.28, 0.12),
        opacity,
        rotate: degrees(34),
      });
      pageCountTotal += 1;
    }

    const bytes = await doc.save();
    out.push({
      ...file,
      bytes,
      meta: { ...file.meta, pages: pages.length, stamped: safeText },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Stamped "${safeText}" on ${pageCountTotal} page${pageCountTotal === 1 ? '' : 's'}`,
  };
}

async function normalizeImageToPngBytes(file: FileArtifact): Promise<Uint8Array> {
  if (file.mimeType === 'image/png' || file.mimeType === 'image/jpeg') {
    return file.bytes;
  }
  const blob = new Blob([new Uint8Array(file.bytes)], { type: file.mimeType });
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    ctx.drawImage(bitmap, 0, 0);
    const pngBlob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png')
    );
    return new Uint8Array(await pngBlob.arrayBuffer());
  } finally {
    bitmap.close();
  }
}

export async function processImagesToPdf(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const images = inputs.filter((f) => f.mimeType.startsWith('image/') && !f.mimeType.includes('svg'));
  const others = inputs.filter((f) => !f.mimeType.startsWith('image/') || f.mimeType.includes('svg'));
  const warnings = others.map((f) => `Passed through non-image: ${f.name}`);

  if (images.length === 0) {
    return { artifacts: inputs, warnings: ['No images received to bind into PDF'], summary: '0 images' };
  }

  const margin = Math.max(0, Math.min(100, Number(config.margin) || 28));
  const doc = await PDFDocument.create();

  for (const imgFile of images) {
    const raw = await normalizeImageToPngBytes(imgFile);
    const embedded =
      imgFile.mimeType === 'image/jpeg' ? await doc.embedJpg(raw) : await doc.embedPng(raw);
    const a4W = 595.28;
    const a4H = 841.89;
    const page = doc.addPage([a4W, a4H]);
    const availW = a4W - margin * 2;
    const availH = a4H - margin * 2;
    const scale = Math.min(availW / embedded.width, availH / embedded.height);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;
    page.drawImage(embedded, {
      x: (a4W - drawW) / 2,
      y: (a4H - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  const bytes = await doc.save();
  const outNameRaw = String(config.outputName || 'portfolio.pdf').trim() || 'portfolio.pdf';
  const finalName = outNameRaw.toLowerCase().endsWith('.pdf') ? outNameRaw : `${outNameRaw}.pdf`;

  return {
    artifacts: [
      {
        id: `imgpdf-${Date.now()}`,
        name: finalName,
        mimeType: 'application/pdf',
        bytes,
        originalSize: images.reduce((s, f) => s + f.originalSize, 0),
        meta: { pages: images.length },
      },
      ...others,
    ],
    warnings,
    summary: `Bound ${images.length} images → ${finalName}`,
  };
}
