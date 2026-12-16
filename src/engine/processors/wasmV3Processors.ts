import Papa from 'papaparse';
import { PDFDocument } from 'pdf-lib';
import type { FileArtifact, ProcessorContext, ProcessorOutput } from '../types';

const decoder = new TextDecoder('utf-8', { fatal: false });
const encoder = new TextEncoder();

let cachedSqlModule: Awaited<ReturnType<typeof import('sql.js')['default']>> | null = null;

async function getSqlEngine() {
  if (cachedSqlModule) return cachedSqlModule;
  const mod = await import('sql.js');
  const initSqlJs = mod.default;
  const isNodeRuntime =
    typeof globalThis !== 'undefined' &&
    typeof (globalThis as { process?: { versions?: { node?: string } } }).process?.versions?.node ===
      'string';

  cachedSqlModule = await initSqlJs(
    isNodeRuntime
      ? undefined
      : {
          locateFile: () => {
            const base = import.meta.env?.BASE_URL || './';
            return typeof window !== 'undefined'
              ? new URL(`${base}wasm/sql-wasm.wasm`, window.location.href).href
              : `${base}wasm/sql-wasm.wasm`;
          },
        }
  );
  return cachedSqlModule;
}

function sanitizeIdent(raw: string, fallback: string): string {
  const clean = raw
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!clean || /^\d/.test(clean)) return `${fallback}_${clean || 'tbl'}`;
  return clean.toLowerCase();
}

function escapeSqlIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

export async function processSqlQueryTable(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>,
  ctx?: ProcessorContext
): Promise<ProcessorOutput> {
  const query = String(config.query || 'SELECT * FROM data LIMIT 50').trim();
  const outFormat = String(config.outputFormat || 'json');
  const tableFiles = inputs.filter(
    (f) =>
      f.name.toLowerCase().endsWith('.csv') ||
      f.name.toLowerCase().endsWith('.json') ||
      f.mimeType.includes('csv') ||
      f.mimeType.includes('json')
  );

  if (tableFiles.length === 0) {
    return {
      artifacts: inputs,
      warnings: ['No CSV or JSON tables found for SQL query.'],
      summary: '0 tables',
    };
  }

  ctx?.onProgress?.(20);
  const SQL = await getSqlEngine();
  if (ctx?.signal?.aborted) throw new Error('Run cancelled');

  const db = new SQL.Database();
  const loadedTables: string[] = [];

  try {
    tableFiles.forEach((file, idx) => {
      let rows: Record<string, unknown>[] = [];
      if (file.name.toLowerCase().endsWith('.csv') || file.mimeType.includes('csv')) {
        const parsed = Papa.parse<Record<string, unknown>>(decoder.decode(file.bytes), {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true,
        });
        rows = parsed.data;
      } else {
        const parsed = JSON.parse(decoder.decode(file.bytes));
        rows = Array.isArray(parsed) ? parsed : [parsed];
      }

      if (rows.length === 0) return;

      const colSet = new Set<string>();
      for (const r of rows) {
        if (r && typeof r === 'object') {
          Object.keys(r).forEach((k) => colSet.add(k));
        }
      }
      const cols = Array.from(colSet);
      if (cols.length === 0) return;

      const tableNames = [sanitizeIdent(file.name, `t${idx + 1}`)];
      if (idx === 0 && !tableNames.includes('data')) {
        tableNames.unshift('data');
      }

      for (const tblName of tableNames) {
        const colDefs = cols
          .map((c) => {
            const sample = rows.find((r) => r[c] !== null && r[c] !== undefined)?.[c];
            const sqlType = typeof sample === 'number' ? 'REAL' : 'TEXT';
            return `${escapeSqlIdent(c)} ${sqlType}`;
          })
          .join(', ');

        db.run(`CREATE TABLE IF NOT EXISTS ${escapeSqlIdent(tblName)} (${colDefs});`);
        const placeholders = cols.map(() => '?').join(', ');
        const stmt = db.prepare(
          `INSERT INTO ${escapeSqlIdent(tblName)} (${cols.map(escapeSqlIdent).join(', ')}) VALUES (${placeholders});`
        );
        for (const r of rows) {
          const vals = cols.map((c) => {
            const v = r[c];
            if (v === undefined || v === null) return null;
            if (typeof v === 'object') return JSON.stringify(v);
            if (typeof v === 'boolean') return v ? 1 : 0;
            return v as string | number;
          });
          stmt.run(vals);
        }
        stmt.free();
        loadedTables.push(tblName);
      }
    });

    ctx?.onProgress?.(65);
    const execResults = db.exec(query);
    if (execResults.length === 0) {
      const emptyBytes = encoder.encode(outFormat === 'csv' ? '' : '[]');
      return {
        artifacts: [
          {
            id: `sql-${Date.now()}`,
            name: outFormat === 'csv' ? 'query_result.csv' : 'query_result.json',
            mimeType: outFormat === 'csv' ? 'text/csv' : 'application/json',
            bytes: emptyBytes,
            originalSize: emptyBytes.length,
            meta: { rows: 0, tables: loadedTables.join(', ') },
          },
        ],
        warnings: [],
        summary: 'SQL query returned 0 rows',
      };
    }

    const first = execResults[execResults.length - 1];
    const records = first.values.map((rowVals) => {
      const obj: Record<string, unknown> = {};
      first.columns.forEach((col, i) => {
        obj[col] = rowVals[i];
      });
      return obj;
    });

    const outStr =
      outFormat === 'csv' ? Papa.unparse(records) : JSON.stringify(records, null, 2);
    const bytes = encoder.encode(outStr);
    ctx?.onProgress?.(100);

    return {
      artifacts: [
        {
          id: `sql-${Date.now()}`,
          name: outFormat === 'csv' ? 'sql_result.csv' : 'sql_result.json',
          mimeType: outFormat === 'csv' ? 'text/csv' : 'application/json',
          bytes,
          originalSize: tableFiles.reduce((s, f) => s + f.originalSize, 0),
          meta: { rows: records.length, columns: first.columns.length, engine: 'SQLite-WASM' },
        },
      ],
      warnings: [],
      summary: `SQLite-WASM → ${records.length} row${records.length === 1 ? '' : 's'} × ${first.columns.length} cols`,
    };
  } finally {
    db.close();
  }
}

export async function processOcrExtract(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>,
  ctx?: ProcessorContext
): Promise<ProcessorOutput> {
  const lang = String(config.language || 'eng');
  const outFormat = String(config.outputFormat || 'txt');
  const images = inputs.filter((f) => f.mimeType.startsWith('image/') && !f.mimeType.includes('svg'));
  const warnings: string[] = [];

  if (images.length === 0) {
    return {
      artifacts: inputs,
      warnings: ['No raster images received for OCR text extraction.'],
      summary: '0 images',
    };
  }

  const Tesseract = await import('tesseract.js');
  const out: FileArtifact[] = [];
  let totalChars = 0;

  for (let i = 0; i < images.length; i++) {
    if (ctx?.signal?.aborted) throw new Error('Run cancelled');
    const file = images[i];
    const blob = new Blob([new Uint8Array(file.bytes)], { type: file.mimeType });
    const result = await Tesseract.recognize(blob, lang, {
      logger: (m) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number') {
          const overall = Math.round(((i + m.progress) / images.length) * 100);
          ctx?.onProgress?.(overall);
        }
      },
    });

    const text = result.data.text.trim();
    const confidence = Math.round(result.data.confidence || 0);
    totalChars += text.length;

    const stem = file.name.replace(/\.[^.]+$/, '');
    const payload =
      outFormat === 'json'
        ? JSON.stringify({ file: file.name, language: lang, confidence, text }, null, 2)
        : outFormat === 'md'
          ? `# OCR Extract — ${file.name}\n\n> Language: \`${lang}\` · Confidence: \`${confidence}%\`\n\n${text}\n`
          : `${text}\n`;

    const ext = outFormat === 'json' ? 'json' : outFormat === 'md' ? 'md' : 'txt';
    const mime =
      outFormat === 'json' ? 'application/json' : outFormat === 'md' ? 'text/markdown' : 'text/plain';

    out.push({
      id: `ocr-${file.id}`,
      name: `${stem}.ocr.${ext}`,
      mimeType: mime,
      bytes: encoder.encode(payload),
      originalSize: file.originalSize,
      meta: { language: lang, confidence: `${confidence}%`, chars: text.length },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `OCR (${lang}) → ${totalChars} chars across ${out.length} image${out.length === 1 ? '' : 's'}`,
  };
}

async function getPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
  if (typeof window !== 'undefined') {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(`${base}wasm/pdf.worker.min.mjs`, window.location.href).href;
  }
  return pdfjs;
}

export async function processPdfToImages(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>,
  ctx?: ProcessorContext
): Promise<ProcessorOutput> {
  const format = String(config.format || 'image/png');
  const scale = Math.max(0.75, Math.min(3, Number(config.scale) || 1.5));
  const maxPages = Math.max(1, Math.min(30, Number(config.maxPages) || 10));
  const pdfs = inputs.filter(
    (f) => f.mimeType === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
  );
  const warnings: string[] = [];

  if (pdfs.length === 0) {
    return { artifacts: inputs, warnings: ['No PDF files to render as images.'], summary: '0 PDFs' };
  }

  const pdfjs = await getPdfJs();
  const out: FileArtifact[] = [];
  const ext = format === 'image/webp' ? 'webp' : format === 'image/jpeg' ? 'jpg' : 'png';

  for (const file of pdfs) {
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(file.bytes) });
    const pdfDoc = await loadingTask.promise;
    const count = Math.min(pdfDoc.numPages, maxPages);
    const stem = file.name.replace(/\.pdf$/i, '');

    for (let p = 1; p <= count; p++) {
      if (ctx?.signal?.aborted) throw new Error('Run cancelled');
      const page = await pdfDoc.getPage(p);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas 2D unavailable');

      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: context, viewport, canvas }).promise;

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('PDF page encode failed'))),
          format,
          format === 'image/png' ? undefined : 0.9
        )
      );
      const bytes = new Uint8Array(await blob.arrayBuffer());
      out.push({
        id: `${file.id}-img-${p}`,
        name: `${stem}_p${String(p).padStart(2, '0')}.${ext}`,
        mimeType: format,
        bytes,
        originalSize: Math.round(file.originalSize / count),
        meta: { width: canvas.width, height: canvas.height, page: p },
      });
      ctx?.onProgress?.(Math.round((p / count) * 100));
    }
  }

  return {
    artifacts: out,
    warnings,
    summary: `Rendered ${out.length} PDF page${out.length === 1 ? '' : 's'} → ${ext.toUpperCase()}`,
  };
}

export async function processPdfPixelRedact(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>,
  ctx?: ProcessorContext
): Promise<ProcessorOutput> {
  const zone = String(config.zone || 'header-footer');
  const dpiScale = Math.max(1, Math.min(2.5, Number(config.scale) || 1.5));
  const pdfs = inputs.filter(
    (f) => f.mimeType === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
  );
  const warnings: string[] = [];

  if (pdfs.length === 0) {
    return { artifacts: inputs, warnings: ['No PDF files received for pixel redaction.'], summary: '0 PDFs' };
  }

  const pdfjs = await getPdfJs();
  const out: FileArtifact[] = [];

  for (const file of pdfs) {
    const srcPdf = await pdfjs.getDocument({ data: new Uint8Array(file.bytes) }).promise;
    const flattened = await PDFDocument.create();
    const total = Math.min(srcPdf.numPages, 25);

    for (let p = 1; p <= total; p++) {
      if (ctx?.signal?.aborted) throw new Error('Run cancelled');
      const page = await srcPdf.getPage(p);
      const viewport = page.getViewport({ scale: dpiScale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const c = canvas.getContext('2d');
      if (!c) throw new Error('Canvas unavailable');

      c.fillStyle = '#FFFFFF';
      c.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: c, viewport, canvas }).promise;

      // Burn permanent matte-black pixels into targeted region(s) so underlying text is 100% destroyed
      c.fillStyle = '#0D0E10';
      if (zone === 'header-footer' || zone === 'header') {
        c.fillRect(0, 0, canvas.width, Math.round(canvas.height * 0.14));
      }
      if (zone === 'header-footer' || zone === 'footer') {
        c.fillRect(0, Math.round(canvas.height * 0.88), canvas.width, Math.round(canvas.height * 0.12));
      }
      if (zone === 'top-quarter') {
        c.fillRect(0, 0, canvas.width, Math.round(canvas.height * 0.25));
      }

      const jpgBlob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPEG raster encode failed'))), 'image/jpeg', 0.92)
      );
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const embedded = await flattened.embedJpg(jpgBytes);
      const newPage = flattened.addPage([viewport.width / dpiScale, viewport.height / dpiScale]);
      newPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: viewport.width / dpiScale,
        height: viewport.height / dpiScale,
      });
      ctx?.onProgress?.(Math.round((p / total) * 100));
    }

    flattened.setAuthor('');
    flattened.setCreator('');
    flattened.setProducer('');
    const bytes = await flattened.save();
    out.push({
      ...file,
      name: file.name.replace(/\.pdf$/i, '_redacted.pdf'),
      bytes,
      meta: { pages: total, pixelFlattened: true, textLayerRemoved: true, zone },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Raster-redacted ${out.length} PDF${out.length === 1 ? '' : 's'} (0 selectable text)`,
  };
}
