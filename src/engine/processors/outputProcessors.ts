import JSZip from 'jszip';
import type { FileArtifact } from '../types';

function splitFilename(name: string): { stem: string; ext: string } {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return { stem: name, ext: '' };
  return { stem: name.slice(0, dot), ext: name.slice(dot + 1) };
}

function formatName(stem: string, transform: string): string {
  if (transform === 'lower') return stem.toLowerCase();
  if (transform === 'slug') {
    return stem
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'file';
  }
  return stem;
}

export async function processBatchRename(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const pattern = String(config.pattern || '{name}_{index}.{ext}');
  const caseTransform = String(config.caseTransform || 'slug');
  const today = new Date().toISOString().slice(0, 10);
  const used = new Set<string>();

  const out = inputs.map((file, idx) => {
    const { stem, ext } = splitFilename(file.name);
    const cleanStem = formatName(stem, caseTransform);
    const padded = String(idx + 1).padStart(2, '0');
    let next = pattern
      .replace(/\{name\}/g, cleanStem)
      .replace(/\{index\}/g, padded)
      .replace(/\{date\}/g, today)
      .replace(/\{ext\}/g, ext || 'bin');

    if (!ext && next.endsWith('.')) next = next.slice(0, -1);

    // Ensure unique filenames inside the batch
    if (used.has(next)) {
      const split = splitFilename(next);
      next = split.ext ? `${split.stem}-${padded}.${split.ext}` : `${split.stem}-${padded}`;
    }
    used.add(next);

    return {
      ...file,
      name: next,
      meta: { ...file.meta, originalName: file.name },
    };
  });

  return {
    artifacts: out,
    warnings: [],
    summary: `Renamed ${out.length} file${out.length === 1 ? '' : 's'}`,
  };
}

export async function processOutputExport(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const bundleAsZip = Boolean(config.bundleAsZip ?? true);
  if (!bundleAsZip || inputs.length === 0) {
    return {
      artifacts: inputs,
      warnings: [],
      summary: `${inputs.length} file${inputs.length === 1 ? '' : 's'} ready to download`,
    };
  }

  const zip = new JSZip();
  const seenNames = new Map<string, number>();

  for (const file of inputs) {
    const count = seenNames.get(file.name) ?? 0;
    seenNames.set(file.name, count + 1);
    let safeName = file.name;
    if (count > 0) {
      const { stem, ext } = splitFilename(file.name);
      safeName = ext ? `${stem}_${count + 1}.${ext}` : `${stem}_${count + 1}`;
    }
    zip.file(safeName, file.bytes);
  }

  const zipBytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const rawName = String(config.zipName || 'byteloom-output.zip').trim() || 'byteloom-output.zip';
  const finalName = rawName.toLowerCase().endsWith('.zip') ? rawName : `${rawName}.zip`;
  const origTotal = inputs.reduce((s, f) => s + f.originalSize, 0);

  return {
    artifacts: [
      {
        id: `zip-${Date.now()}`,
        name: finalName,
        mimeType: 'application/zip',
        bytes: zipBytes,
        originalSize: origTotal,
        meta: { bundledFiles: inputs.length, fileList: inputs.map((f) => f.name).join(', ') },
      },
      ...inputs,
    ],
    warnings: [],
    summary: `Bundled ${inputs.length} file${inputs.length === 1 ? '' : 's'} → ${finalName}`,
  };
}
