import type { FileArtifact } from '../types';

function isImage(file: FileArtifact): boolean {
  return file.mimeType.startsWith('image/') && !file.mimeType.includes('svg');
}

async function decodeImg(
  file: FileArtifact
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => void; cleanup: () => void }> {
  const blob = new Blob([new Uint8Array(file.bytes)], { type: file.mimeType });
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(blob);
    return {
      width: bmp.width,
      height: bmp.height,
      draw: (ctx, sx, sy, sw, sh, dx, dy, dw, dh) => ctx.drawImage(bmp, sx, sy, sw, sh, dx, dy, dw, dh),
      cleanup: () => bmp.close(),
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
    draw: (ctx, sx, sy, sw, sh, dx, dy, dw, dh) => ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh),
    cleanup: () => URL.revokeObjectURL(url),
  };
}

async function canvasToBytes(canvas: HTMLCanvasElement, mime: string, quality = 0.9): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas encode failed'))), mime, quality)
  );
  return new Uint8Array(await blob.arrayBuffer());
}

const ASPECT_DIMS: Record<string, [number, number]> = {
  '1:1': [1080, 1080],
  '16:9': [1280, 720],
  '9:16': [1080, 1920],
  '4:5': [1080, 1350],
};

export async function processImageCropPad(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const ratio = String(config.aspectRatio || '1:1');
  const fitMode = String(config.fitMode || 'cover');
  const matte = String(config.matteColor || '#18191B');
  const [targetW, targetH] = ASPECT_DIMS[ratio] ?? [1080, 1080];
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let count = 0;

  for (const file of inputs) {
    if (!isImage(file)) {
      out.push(file);
      warnings.push(`Skipped non-image: ${file.name}`);
      continue;
    }
    const img = await decodeImg(file);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');

      ctx.fillStyle = matte;
      ctx.fillRect(0, 0, targetW, targetH);

      const srcRatio = img.width / img.height;
      const dstRatio = targetW / targetH;

      if (fitMode === 'cover') {
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (srcRatio > dstRatio) {
          sw = img.height * dstRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / dstRatio;
          sy = (img.height - sh) / 2;
        }
        img.draw(ctx, sx, sy, sw, sh, 0, 0, targetW, targetH);
      } else {
        const scale = Math.min(targetW / img.width, targetH / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        img.draw(ctx, 0, 0, img.width, img.height, (targetW - dw) / 2, (targetH - dh) / 2, dw, dh);
      }

      const bytes = await canvasToBytes(canvas, file.mimeType, 0.92);
      count += 1;
      out.push({
        ...file,
        bytes,
        meta: { ...file.meta, width: targetW, height: targetH, aspectRatio: ratio, fitMode },
      });
    } finally {
      img.cleanup();
    }
  }

  return {
    artifacts: out,
    warnings,
    summary: `Framed ${count} image${count === 1 ? '' : 's'} → ${ratio} (${fitMode})`,
  };
}

export async function processImageCollage(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const images = inputs.filter(isImage);
  const others = inputs.filter((f) => !isImage(f));
  const warnings = others.map((f) => `Passed through non-image: ${f.name}`);

  if (images.length === 0) {
    return { artifacts: inputs, warnings: ['No images to arrange into contact sheet'], summary: '0 images' };
  }

  const cols = Math.max(1, Math.min(5, Number(config.columns) || 3));
  const gap = Math.max(0, Math.min(64, Number(config.gap) || 20));
  const bg = String(config.background || '#F3F2EE');
  const showCaptions = Boolean(config.showCaptions ?? true);

  const cellW = 420;
  const cellH = 310;
  const captionH = showCaptions ? 34 : 0;
  const rows = Math.ceil(images.length / cols);
  const totalW = gap * (cols + 1) + cols * cellW;
  const totalH = gap * (rows + 1) + rows * (cellH + captionH);

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, totalW, totalH);

  for (let i = 0; i < images.length; i++) {
    const file = images[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = gap + col * (cellW + gap);
    const y = gap + row * (cellH + captionH + gap);

    const img = await decodeImg(file);
    try {
      const scale = Math.min(cellW / img.width, cellH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y, cellW, cellH);
      img.draw(ctx, 0, 0, img.width, img.height, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
      ctx.strokeStyle = 'rgba(24,25,27,0.16)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, cellW, cellH);
    } finally {
      img.cleanup();
    }

    if (showCaptions) {
      ctx.fillStyle = bg.toLowerCase().startsWith('#1') ? '#F2F0EB' : '#18191B';
      ctx.font = '500 15px ui-monospace, Menlo, monospace';
      ctx.fillText(file.name.slice(0, 34), x + 4, y + cellH + 22);
    }
  }

  const bytes = await canvasToBytes(canvas, 'image/png', 0.95);
  const outName = String(config.outputName || 'contact-sheet.png').trim() || 'contact-sheet.png';

  return {
    artifacts: [
      {
        id: `collage-${Date.now()}`,
        name: outName.endsWith('.png') ? outName : `${outName}.png`,
        mimeType: 'image/png',
        bytes,
        originalSize: images.reduce((s, f) => s + f.originalSize, 0),
        meta: { width: totalW, height: totalH, tiles: images.length },
      },
      ...others,
    ],
    warnings,
    summary: `Built ${cols}-col contact sheet (${images.length} tiles · ${totalW}×${totalH})`,
  };
}

// --- Pure PCM WAV Decoder / Encoder + Browser AudioContext Fallback ---

interface DecodedPcm {
  sampleRate: number;
  channels: Float32Array[];
}

function parseWavPcm(bytes: Uint8Array): DecodedPcm | null {
  if (bytes.length < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== 'RIFF' || wave !== 'WAVE') return null;

  let offset = 12;
  let numChannels = 1;
  let sampleRate = 44100;
  let bitsPerSample = 16;
  let audioFormat = 1;
  let dataStart = -1;
  let dataSize = 0;

  while (offset + 8 <= bytes.length) {
    const id = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const size = view.getUint32(offset + 4, true);
    if (id === 'fmt ') {
      audioFormat = view.getUint16(offset + 8, true);
      numChannels = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
      bitsPerSample = view.getUint16(offset + 22, true);
    } else if (id === 'data') {
      dataStart = offset + 8;
      dataSize = Math.min(size, bytes.length - dataStart);
      break;
    }
    offset += 8 + size + (size % 2);
  }

  if (dataStart < 0 || audioFormat !== 1 || bitsPerSample !== 16) return null;
  const totalSamples = Math.floor(dataSize / (2 * numChannels));
  const channels = Array.from({ length: numChannels }, () => new Float32Array(totalSamples));

  let pos = dataStart;
  for (let i = 0; i < totalSamples; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      channels[ch][i] = view.getInt16(pos, true) / 32768;
      pos += 2;
    }
  }
  return { sampleRate, channels };
}

export function encodeWavPcm16(channels: Float32Array[], sampleRate: number): Uint8Array {
  const numChannels = channels.length;
  const numFrames = channels[0]?.length ?? 0;
  const dataSize = numFrames * numChannels * 2;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let pos = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      pos += 2;
    }
  }
  return new Uint8Array(buf);
}

async function decodeAudio(file: FileArtifact): Promise<DecodedPcm | null> {
  const direct = parseWavPcm(file.bytes);
  if (direct) return direct;

  if (typeof AudioContext !== 'undefined') {
    const ctx = new AudioContext();
    try {
      const copy = new Uint8Array(file.bytes).buffer;
      const decoded = await ctx.decodeAudioData(copy);
      const channels: Float32Array[] = [];
      for (let c = 0; c < decoded.numberOfChannels; c++) {
        channels.push(new Float32Array(decoded.getChannelData(c)));
      }
      return { sampleRate: decoded.sampleRate, channels };
    } finally {
      await ctx.close();
    }
  }
  return null;
}

function resampleLinear(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = input[idx] ?? 0;
    const b = input[Math.min(input.length - 1, idx + 1)] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

function computePeaksString(channel: Float32Array, bars = 56): string {
  if (channel.length === 0) return '';
  const step = Math.max(1, Math.floor(channel.length / bars));
  const peaks: number[] = [];
  for (let i = 0; i < bars; i++) {
    const start = i * step;
    const end = Math.min(channel.length, start + step);
    let maxVal = 0;
    for (let j = start; j < end; j++) {
      const a = Math.abs(channel[j]);
      if (a > maxVal) maxVal = a;
    }
    peaks.push(Math.round(maxVal * 100));
  }
  return peaks.join(',');
}

export async function processAudioTransform(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const trimStart = Math.max(0, Number(config.trimStartSec) || 0);
  const trimEnd = Math.max(0, Number(config.trimEndSec) || 0);
  const normalize = Boolean(config.normalize ?? true);
  const mono = Boolean(config.mono ?? true);
  const rateSetting = String(config.sampleRate || 'keep');

  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let processed = 0;

  for (const file of inputs) {
    const isAudio =
      file.mimeType.startsWith('audio/') || /\.(wav|mp3|ogg|m4a|flac)$/i.test(file.name);
    if (!isAudio) {
      out.push(file);
      warnings.push(`Skipped non-audio: ${file.name}`);
      continue;
    }

    const pcm = await decodeAudio(file);
    if (!pcm) {
      warnings.push(`Unsupported audio codec in ${file.name}`);
      out.push(file);
      continue;
    }

    const totalFrames = pcm.channels[0].length;
    const startIdx = Math.min(totalFrames, Math.floor(trimStart * pcm.sampleRate));
    const endIdx =
      trimEnd > trimStart
        ? Math.min(totalFrames, Math.floor(trimEnd * pcm.sampleRate))
        : totalFrames;

    let workChannels: Float32Array[] = pcm.channels.map(
      (ch) => new Float32Array(ch.slice(startIdx, Math.max(startIdx + 1, endIdx)))
    );

    if (mono && workChannels.length > 1) {
      const len = workChannels[0].length;
      const mixed = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        let sum = 0;
        for (let c = 0; c < workChannels.length; c++) sum += workChannels[c][i];
        mixed[i] = sum / workChannels.length;
      }
      workChannels = [mixed];
    }

    let outRate = pcm.sampleRate;
    if (rateSetting !== 'keep') {
      const targetRate = Number(rateSetting);
      if (targetRate > 0 && targetRate !== outRate) {
        workChannels = workChannels.map((ch) => resampleLinear(ch, outRate, targetRate));
        outRate = targetRate;
      }
    }

    let peak = 0;
    for (const ch of workChannels) {
      for (let i = 0; i < ch.length; i++) {
        const a = Math.abs(ch[i]);
        if (a > peak) peak = a;
      }
    }
    if (normalize && peak > 0.0001) {
      const targetPeak = 0.891; // -1 dBFS broadcast ceiling
      const gain = targetPeak / peak;
      for (const ch of workChannels) {
        for (let i = 0; i < ch.length; i++) {
          ch[i] = Math.max(-1, Math.min(1, ch[i] * gain));
        }
      }
    }

    const wavBytes = encodeWavPcm16(workChannels, outRate);
    const durationSec = Number((workChannels[0].length / outRate).toFixed(2));
    const dot = file.name.lastIndexOf('.');
    const base = dot > 0 ? file.name.slice(0, dot) : file.name;
    processed += 1;

    out.push({
      ...file,
      name: `${base}.wav`,
      mimeType: 'audio/wav',
      bytes: wavBytes,
      meta: {
        ...file.meta,
        durationSec,
        sampleRate: outRate,
        channels: workChannels.length,
        normalized: normalize,
        peaks: computePeaksString(workChannels[0]),
      },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Processed ${processed} audio clip${processed === 1 ? '' : 's'} (${normalize ? '-1 dB norm' : 'raw'})`,
  };
}
