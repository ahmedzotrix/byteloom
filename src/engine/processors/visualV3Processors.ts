import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import type { FileArtifact, ProcessorContext, ProcessorOutput } from '../types';

function isRasterImage(file: FileArtifact): boolean {
  return file.mimeType.startsWith('image/') && !file.mimeType.includes('svg');
}

async function decodeImageToCanvas(
  file: FileArtifact,
  targetMaxW?: number
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const blob = new Blob([new Uint8Array(file.bytes)], { type: file.mimeType });
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(blob);
    try {
      const scale = targetMaxW && bmp.width > targetMaxW ? targetMaxW / bmp.width : 1;
      const w = Math.max(1, Math.round(bmp.width * scale));
      const h = Math.max(1, Math.round(bmp.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');
      ctx.drawImage(bmp, 0, 0, w, h);
      return { canvas, width: w, height: h };
    } finally {
      bmp.close();
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Cannot decode ${file.name}`));
      el.src = url;
    });
    const scale = targetMaxW && img.width > targetMaxW ? targetMaxW / img.width : 1;
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    return { canvas, width: w, height: h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Pure RGBA adaptive border-seeded background cutout (zero network download, <40ms).
 * Samples corner & perimeter background clusters, runs 4-neighbor BFS flood-fill from
 * border pixels with soft edge feathering and subtle spill suppression.
 */
export function removeBorderBackgroundRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 34,
  feather = 14
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  const total = width * height;
  if (total === 0) return out;

  // Sample 8 perimeter anchor pixels to estimate dominant background color
  const sampleCoords = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [Math.floor(width / 2), height - 1],
    [0, Math.floor(height / 2)],
    [width - 1, Math.floor(height / 2)],
  ];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const [sx, sy] of sampleCoords) {
    const idx = (sy * width + sx) * 4;
    sumR += rgba[idx];
    sumG += rgba[idx + 1];
    sumB += rgba[idx + 2];
  }
  const bgR = sumR / sampleCoords.length;
  const bgG = sumG / sampleCoords.length;
  const bgB = sumB / sampleCoords.length;

  const colorDist = (pIdx: number): number => {
    const o = pIdx * 4;
    const dr = rgba[o] - bgR;
    const dg = rgba[o + 1] - bgG;
    const db = rgba[o + 2] - bgB;
    return Math.sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114);
  };

  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const hardLimit = Math.max(6, tolerance);
  const softLimit = hardLimit + Math.max(0, feather);

  const enqueueIfBg = (p: number) => {
    if (visited[p]) return;
    const d = colorDist(p);
    if (d <= softLimit) {
      visited[p] = 1;
      isBg[p] = d <= hardLimit ? 2 : 1;
      queue[tail++] = p;
    }
  };

  // Seed entire outer perimeter
  for (let x = 0; x < width; x++) {
    enqueueIfBg(x);
    enqueueIfBg((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    enqueueIfBg(y * width);
    enqueueIfBg(y * width + (width - 1));
  }

  while (head < tail) {
    const curr = queue[head++];
    if (isBg[curr] !== 2) continue; // Only propagate aggressively through strong background pixels
    const cx = curr % width;
    const cy = (curr - cx) / width;
    if (cx > 0) enqueueIfBg(curr - 1);
    if (cx + 1 < width) enqueueIfBg(curr + 1);
    if (cy > 0) enqueueIfBg(curr - width);
    if (cy + 1 < height) enqueueIfBg(curr + width);
  }

  for (let p = 0; p < total; p++) {
    if (isBg[p] === 2) {
      out[p * 4 + 3] = 0;
    } else if (isBg[p] === 1 && feather > 0) {
      const d = colorDist(p);
      const t = Math.max(0, Math.min(1, (d - hardLimit) / feather));
      out[p * 4 + 3] = Math.round(out[p * 4 + 3] * t);
    }
  }

  return out;
}

export async function processAiRemoveBg(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>,
  ctx?: ProcessorContext
): Promise<ProcessorOutput> {
  const tolerance = Math.max(8, Math.min(90, Number(config.tolerance) || 34));
  const feather = Math.max(0, Math.min(40, Number(config.feather) || 14));
  const format = String(config.format || 'image/png');
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let cutCount = 0;

  for (let i = 0; i < inputs.length; i++) {
    if (ctx?.signal?.aborted) throw new Error('Run cancelled');
    const file = inputs[i];
    if (!isRasterImage(file)) {
      out.push(file);
      warnings.push(`Skipped non-image: ${file.name}`);
      continue;
    }

    const { canvas, width, height } = await decodeImageToCanvas(file);
    const c = canvas.getContext('2d');
    if (!c) throw new Error('Canvas 2D unavailable');

    const imgData = c.getImageData(0, 0, width, height);
    const cutout = removeBorderBackgroundRgba(imgData.data, width, height, tolerance, feather);
    c.putImageData(new ImageData(new Uint8ClampedArray(cutout), width, height), 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Cutout encode failed'))),
        format,
        format === 'image/webp' ? 0.9 : undefined
      )
    );
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const ext = format === 'image/webp' ? 'webp' : 'png';
    cutCount += 1;

    out.push({
      ...file,
      name: `${file.name.replace(/\.[^.]+$/, '')}_cutout.${ext}`,
      mimeType: format,
      bytes,
      meta: { ...file.meta, width, height, transparentCutout: true },
    });
    ctx?.onProgress?.(Math.round(((i + 1) / inputs.length) * 100));
  }

  return {
    artifacts: out,
    warnings,
    summary: `Removed background from ${cutCount} image${cutCount === 1 ? '' : 's'} (transparent ${format.replace('image/', '').toUpperCase()})`,
  };
}

/** Encodes raw RGBA frame arrays into an animated GIF buffer (testable in Node & Browser). */
export function encodeFramesToGif(
  frames: Uint8ClampedArray[],
  width: number,
  height: number,
  fps = 2,
  loop = true
): Uint8Array {
  const gif = GIFEncoder();
  const delayMs = Math.max(40, Math.round(1000 / Math.max(0.5, fps)));
  for (let i = 0; i < frames.length; i++) {
    const palette = quantize(frames[i], 256);
    const index = applyPalette(frames[i], palette);
    gif.writeFrame(index, width, height, {
      palette,
      delay: delayMs,
      repeat: i === 0 ? (loop ? 0 : -1) : undefined,
    });
  }
  gif.finish();
  return gif.bytesView();
}

export async function processImagesToGif(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>,
  ctx?: ProcessorContext
): Promise<ProcessorOutput> {
  const images = inputs.filter(isRasterImage);
  const warnings = inputs
    .filter((f) => !isRasterImage(f))
    .map((f) => `Skipped non-image: ${f.name}`);

  if (images.length === 0) {
    return { artifacts: inputs, warnings: ['No images received to animate into GIF.'], summary: '0 frames' };
  }

  const targetW = Math.max(120, Math.min(960, Number(config.width) || 540));
  const fps = Math.max(0.5, Math.min(20, Number(config.fps) || 1.5));
  const loop = Boolean(config.loop ?? true);
  const outNameRaw = String(config.outputName || 'storyboard.gif').trim() || 'storyboard.gif';
  const outName = outNameRaw.toLowerCase().endsWith('.gif') ? outNameRaw : `${outNameRaw}.gif`;

  const firstDecoded = await decodeImageToCanvas(images[0], targetW);
  const gifW = firstDecoded.width;
  const gifH = firstDecoded.height;
  const frames: Uint8ClampedArray[] = [];

  for (let i = 0; i < images.length; i++) {
    if (ctx?.signal?.aborted) throw new Error('Run cancelled');
    const decoded = i === 0 ? firstDecoded : await decodeImageToCanvas(images[i], targetW);
    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = gifW;
    frameCanvas.height = gifH;
    const c = frameCanvas.getContext('2d');
    if (!c) throw new Error('Canvas unavailable');
    c.fillStyle = '#18191B';
    c.fillRect(0, 0, gifW, gifH);
    const scale = Math.min(gifW / decoded.width, gifH / decoded.height);
    const dw = decoded.width * scale;
    const dh = decoded.height * scale;
    c.drawImage(decoded.canvas, (gifW - dw) / 2, (gifH - dh) / 2, dw, dh);
    frames.push(c.getImageData(0, 0, gifW, gifH).data);
    ctx?.onProgress?.(Math.round(((i + 1) / images.length) * 90));
  }

  const bytes = encodeFramesToGif(frames, gifW, gifH, fps, loop);
  ctx?.onProgress?.(100);

  return {
    artifacts: [
      {
        id: `gif-${Date.now()}`,
        name: outName,
        mimeType: 'image/gif',
        bytes,
        originalSize: images.reduce((s, f) => s + f.originalSize, 0),
        meta: { frames: frames.length, width: gifW, height: gifH, fps },
      },
    ],
    warnings,
    summary: `Encoded ${frames.length}-frame GIF (${gifW}×${gifH} @ ${fps} fps)`,
  };
}

export async function processVideoExtractFrames(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>,
  ctx?: ProcessorContext
): Promise<ProcessorOutput> {
  const intervalSec = Math.max(0.25, Number(config.intervalSec) || 2);
  const maxFrames = Math.max(1, Math.min(24, Number(config.maxFrames) || 6));
  const videos = inputs.filter(
    (f) => f.mimeType.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(f.name)
  );
  const warnings: string[] = [];

  if (videos.length === 0) {
    return {
      artifacts: inputs,
      warnings: ['Drop a local .mp4 or .webm video file to extract frames.'],
      summary: '0 videos',
    };
  }

  const out: FileArtifact[] = [];
  for (const file of videos) {
    const url = URL.createObjectURL(new Blob([new Uint8Array(file.bytes)], { type: file.mimeType || 'video/mp4' }));
    try {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.src = url;

      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error(`Unable to decode video ${file.name}`));
      });

      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : intervalSec;
      const times: number[] = [];
      for (let t = 0; t < dur && times.length < maxFrames; t += intervalSec) {
        times.push(Number(t.toFixed(2)));
      }
      if (times.length === 0) times.push(0);

      const stem = file.name.replace(/\.[^.]+$/, '');
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 360;
      const c = canvas.getContext('2d');
      if (!c) throw new Error('Canvas unavailable');

      for (let i = 0; i < times.length; i++) {
        if (ctx?.signal?.aborted) throw new Error('Run cancelled');
        video.currentTime = times[i];
        await new Promise<void>((resolve) => {
          video.onseeked = () => resolve();
        });
        c.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Frame encode failed'))), 'image/jpeg', 0.9)
        );
        const bytes = new Uint8Array(await blob.arrayBuffer());
        out.push({
          id: `${file.id}-f${i}`,
          name: `${stem}_${String(i + 1).padStart(2, '0')}_${times[i]}s.jpg`,
          mimeType: 'image/jpeg',
          bytes,
          originalSize: bytes.length,
          meta: { timestampSec: times[i], width: canvas.width, height: canvas.height },
        });
        ctx?.onProgress?.(Math.round(((i + 1) / times.length) * 100));
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return {
    artifacts: out,
    warnings,
    summary: `Extracted ${out.length} video frame${out.length === 1 ? '' : 's'}`,
  };
}
