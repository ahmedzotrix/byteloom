import type { FileArtifact } from '../types';

function isImageArtifact(file: FileArtifact): boolean {
  return file.mimeType.startsWith('image/') && !file.mimeType.includes('svg');
}

function replaceExt(filename: string, newExt: string): string {
  const dot = filename.lastIndexOf('.');
  const base = dot > 0 ? filename.slice(0, dot) : filename;
  return `${base}.${newExt}`;
}

function mimeToExt(mime: string): string {
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/jpeg') return 'jpg';
  return 'png';
}

async function decodeImage(
  file: FileArtifact
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; cleanup: () => void }> {
  const blob = new Blob([new Uint8Array(file.bytes)], { type: file.mimeType });
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }
  const url = URL.createObjectURL(blob);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Unable to decode image ${file.name}`));
    el.src = url;
  });
  return {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
    cleanup: () => URL.revokeObjectURL(url),
  };
}

async function canvasToBytes(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<{ bytes: Uint8Array; actualMime: string }> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error(`Canvas failed to encode ${mimeType}`));
      },
      mimeType,
      mimeType === 'image/png' ? undefined : Math.max(0.1, Math.min(1, quality))
    );
  });
  const buf = await blob.arrayBuffer();
  return { bytes: new Uint8Array(buf), actualMime: blob.type || mimeType };
}

export async function processImageResize(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const maxWidth = Math.max(32, Number(config.maxWidth) || 1080);
  const maxHeight = Math.max(32, Number(config.maxHeight) || 1080);
  const maintainAspect = Boolean(config.maintainAspect ?? true);
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let resizedCount = 0;

  for (const file of inputs) {
    if (!isImageArtifact(file)) {
      out.push(file);
      warnings.push(`Skipped non-image: ${file.name}`);
      continue;
    }

    const img = await decodeImage(file);
    try {
      let targetW = maxWidth;
      let targetH = maxHeight;
      if (maintainAspect) {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        targetW = Math.max(1, Math.round(img.width * scale));
        targetH = Math.max(1, Math.round(img.height * scale));
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      img.draw(ctx, targetW, targetH);

      const { bytes, actualMime } = await canvasToBytes(canvas, file.mimeType, 0.92);
      resizedCount += 1;
      out.push({
        ...file,
        bytes,
        mimeType: actualMime,
        meta: {
          ...file.meta,
          width: targetW,
          height: targetH,
          prevDimensions: `${img.width}x${img.height}`,
        },
      });
    } finally {
      img.cleanup();
    }
  }

  return {
    artifacts: out,
    warnings,
    summary: `Resized ${resizedCount} image${resizedCount === 1 ? '' : 's'} (≤ ${maxWidth}×${maxHeight})`,
  };
}

export async function processImageConvert(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const targetMime = String(config.format || 'image/webp');
  const qualityPct = Math.max(10, Math.min(100, Number(config.quality) || 82));
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let converted = 0;

  for (const file of inputs) {
    if (!isImageArtifact(file)) {
      out.push(file);
      warnings.push(`Skipped non-image: ${file.name}`);
      continue;
    }

    const img = await decodeImage(file);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');
      if (targetMime === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, img.width, img.height);
      }
      img.draw(ctx, img.width, img.height);

      const { bytes, actualMime } = await canvasToBytes(canvas, targetMime, qualityPct / 100);
      converted += 1;
      out.push({
        ...file,
        name: replaceExt(file.name, mimeToExt(actualMime)),
        mimeType: actualMime,
        bytes,
        meta: {
          ...file.meta,
          exifStripped: true,
          width: img.width,
          height: img.height,
          quality: qualityPct,
        },
      });
    } finally {
      img.cleanup();
    }
  }

  return {
    artifacts: out,
    warnings,
    summary: `${converted} → ${mimeToExt(targetMime).toUpperCase()} (${qualityPct}% · EXIF stripped)`,
  };
}

export async function processImageWatermark(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const text = String(config.text || 'ByteLoom Local').trim();
  const position = String(config.position || 'bottom-end');
  const opacity = Math.max(0.05, Math.min(1, (Number(config.opacity) || 45) / 100));
  const fontSize = Math.max(12, Math.min(140, Number(config.fontSize) || 28));
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let stamped = 0;

  for (const file of inputs) {
    if (!isImageArtifact(file) || !text) {
      out.push(file);
      continue;
    }
    const img = await decodeImage(file);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');
      img.draw(ctx, img.width, img.height);

      const scaledFont = Math.max(14, Math.round((fontSize * Math.min(img.width, img.height)) / 900));
      ctx.save();
      ctx.font = `600 ${scaledFont}px "Rubik", system-ui, sans-serif`;
      ctx.globalAlpha = opacity;

      if (position === 'center') {
        ctx.translate(img.width / 2, img.height / 2);
        ctx.rotate(-Math.PI / 6);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = Math.max(2, scaledFont / 12);
        ctx.strokeText(text, 0, 0);
        ctx.fillText(text, 0, 0);
      } else if (position === 'tiled') {
        ctx.rotate(-Math.PI / 6);
        ctx.fillStyle = '#FFFFFF';
        const stepX = Math.max(180, scaledFont * text.length * 0.85);
        const stepY = Math.max(110, scaledFont * 3.8);
        for (let y = -img.height; y < img.height * 2; y += stepY) {
          for (let x = -img.width; x < img.width * 2; x += stepX) {
            ctx.fillText(text, x, y);
          }
        }
      } else {
        const pad = Math.round(scaledFont * 0.9);
        const metrics = ctx.measureText(text);
        const boxW = metrics.width + pad * 1.1;
        const boxH = scaledFont + pad * 0.65;
        const bx = img.width - boxW - pad;
        const by = img.height - boxH - pad;
        ctx.fillStyle = 'rgba(24, 25, 27, 0.72)';
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.globalAlpha = Math.min(1, opacity + 0.35);
        ctx.fillStyle = '#F3F2EE';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, bx + pad * 0.55, by + boxH / 2);
      }
      ctx.restore();

      const { bytes, actualMime } = await canvasToBytes(canvas, file.mimeType, 0.9);
      stamped += 1;
      out.push({
        ...file,
        bytes,
        mimeType: actualMime,
        meta: { ...file.meta, watermarked: true },
      });
    } finally {
      img.cleanup();
    }
  }

  return {
    artifacts: out,
    warnings,
    summary: `Stamped ${stamped} image${stamped === 1 ? '' : 's'}`,
  };
}

export async function processImageFilter(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const filter = String(config.filter || 'grayscale');
  const rotateDeg = Number(config.rotate) || 0;
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let count = 0;

  for (const file of inputs) {
    if (!isImageArtifact(file)) {
      out.push(file);
      warnings.push(`Skipped non-image: ${file.name}`);
      continue;
    }

    const img = await decodeImage(file);
    try {
      const swap = rotateDeg === 90 || rotateDeg === 270;
      const outW = swap ? img.height : img.width;
      const outH = swap ? img.width : img.height;

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');

      ctx.save();
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate((rotateDeg * Math.PI) / 180);
      img.draw(ctx, img.width, img.height);
      ctx.restore();

      if (filter !== 'none') {
        const imageData = ctx.getImageData(0, 0, outW, outH);
        const d = imageData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          if (filter === 'grayscale') {
            const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
            d[i] = lum;
            d[i + 1] = lum;
            d[i + 2] = lum;
          } else if (filter === 'sepia') {
            d[i] = Math.min(255, Math.round(r * 0.393 + g * 0.769 + b * 0.189));
            d[i + 1] = Math.min(255, Math.round(r * 0.349 + g * 0.686 + b * 0.168));
            d[i + 2] = Math.min(255, Math.round(r * 0.272 + g * 0.534 + b * 0.131));
          } else if (filter === 'high-contrast') {
            const factor = 1.45;
            d[i] = Math.max(0, Math.min(255, Math.round((r - 128) * factor + 128)));
            d[i + 1] = Math.max(0, Math.min(255, Math.round((g - 128) * factor + 128)));
            d[i + 2] = Math.max(0, Math.min(255, Math.round((b - 128) * factor + 128)));
          } else if (filter === 'invert') {
            d[i] = 255 - r;
            d[i + 1] = 255 - g;
            d[i + 2] = 255 - b;
          }
        }
        ctx.putImageData(imageData, 0, 0);
      }

      const { bytes, actualMime } = await canvasToBytes(canvas, file.mimeType, 0.9);
      count += 1;
      out.push({
        ...file,
        bytes,
        mimeType: actualMime,
        meta: { ...file.meta, width: outW, height: outH, filter, rotateDeg },
      });
    } finally {
      img.cleanup();
    }
  }

  return {
    artifacts: out,
    warnings,
    summary: `Applied ${filter}${rotateDeg ? ` + ${rotateDeg}°` : ''} to ${count} image${count === 1 ? '' : 's'}`,
  };
}
