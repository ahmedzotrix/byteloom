import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { encodeWavPcm16 } from './processors/mediaV2Processors';
import type { FileArtifact, SamplePackId } from './types';

const encoder = new TextEncoder();

async function createEditorialPosterPng(
  filename: string,
  title: string,
  subtitle: string,
  palette: { bg: string; accent: string; ink: string; block: string }
): Promise<FileArtifact> {
  const w = 1600;
  const h = 1060;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = palette.block;
  ctx.fillRect(92, 92, 640, 876);

  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(1140, 440, 270, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.ink;
  ctx.fillRect(820, 620, 688, 220);

  ctx.strokeStyle = palette.bg;
  ctx.lineWidth = 4;
  for (let r = 60; r <= 220; r += 40) {
    ctx.beginPath();
    ctx.arc(1140, 440, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = palette.ink;
  ctx.font = '700 72px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, 148, 260);
  ctx.font = '500 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, 148, 326);

  ctx.fillStyle = palette.bg;
  ctx.font = '600 34px monospace';
  ctx.fillText('SYNTHETIC SAMPLE · 1600×1060 PNG', 864, 718);
  ctx.font = '400 26px monospace';
  ctx.fillText('LOCAL PROCESSING DEMO ASSET', 864, 772);

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.moveTo(148 + i * 26, 870);
    ctx.lineTo(148 + i * 26 + 90, 740);
    ctx.stroke();
  }

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG blob failed'))), 'image/png')
  );
  const bytes = new Uint8Array(await blob.arrayBuffer());

  return {
    id: `sample-${filename}`,
    name: filename,
    mimeType: 'image/png',
    bytes,
    originalSize: bytes.length,
    meta: { width: w, height: h, synthetic: true },
  };
}

async function createSamplePdf(
  filename: string,
  heading: string,
  bodyLines: string[],
  author: string
): Promise<FileArtifact> {
  const doc = await PDFDocument.create();
  doc.setTitle(heading);
  doc.setAuthor(author);
  doc.setCreator('Internal Studio Draft Builder v4.2');
  doc.setProducer('Confidential Export Utility');
  doc.setSubject('Synthetic ByteLoom Sample Document');

  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);

  for (let p = 1; p <= 2; p++) {
    const page = doc.addPage([595.28, 841.89]);
    page.drawRectangle({ x: 48, y: 745, width: 499, height: 4, color: rgb(0.83, 0.28, 0.12) });
    page.drawText(`${heading} — Page ${p}`, {
      x: 48,
      y: 766,
      size: 20,
      font: bold,
      color: rgb(0.09, 0.1, 0.11),
    });
    page.drawText(`Embedded Author Metadata: ${author} (Synthetic Sample)`, {
      x: 48,
      y: 716,
      size: 10,
      font: regular,
      color: rgb(0.4, 0.41, 0.43),
    });

    let y = 668;
    for (const line of bodyLines) {
      page.drawText(line, { x: 48, y, size: 12, font: regular, color: rgb(0.14, 0.15, 0.16) });
      y -= 24;
    }
  }

  const bytes = await doc.save();
  return {
    id: `sample-${filename}`,
    name: filename,
    mimeType: 'application/pdf',
    bytes,
    originalSize: bytes.length,
    meta: { pages: 2, author, synthetic: true },
  };
}

function createSyntheticAudioWav(): FileArtifact {
  const sampleRate = 44100;
  const durationSec = 2.4;
  const total = Math.floor(sampleRate * durationSec);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const notes = [261.63, 329.63, 392.0, 523.25];

  for (let i = 0; i < total; i++) {
    const t = i / sampleRate;
    const step = Math.min(notes.length - 1, Math.floor(t / 0.55));
    const localT = t - step * 0.55;
    const env = Math.exp(-localT * 3.8) * Math.min(1, localT * 45);
    const freq = notes[step];
    const sig =
      (Math.sin(2 * Math.PI * freq * t) * 0.65 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.25) *
      env *
      0.24;
    left[i] = sig;
    right[i] = sig * 0.92;
  }

  const bytes = encodeWavPcm16([left, right], sampleRate);
  return {
    id: 'sample-voice-chime',
    name: 'quiet_studio_recording.wav',
    mimeType: 'audio/wav',
    bytes,
    originalSize: bytes.length,
    meta: { durationSec, sampleRate, channels: 2, synthetic: true },
  };
}

function createSampleCsvArtifact(): FileArtifact {
  const csvContent = [
    'id,customer_name,email,phone,ip_address,status,notes',
    '101,Nadia Karim,nadia.karim@example.com,+1-415-555-0192,192.168.14.88,active,Token sk_live_98aBcDeFgHiJkLmNoPqR',
    '102,Omar Haddad,omar.haddad@acme.io,+1-212-555-0147,10.0.42.19,active,Card 4532-1190-8842-7741 verified',
    '103,Nadia Karim,nadia.karim@example.com,+1-415-555-0192,192.168.14.88,active,Duplicate row to remove',
    '104,Elena Novak,elena.novak@studio.org,+44-207-555-0183,172.16.8.204,pending,JWT eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMDQifQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
    '105,Tariq Zayd,tariq.zayd@labs.dev,+1-650-555-0118,203.0.113.54,active,Regular account export',
  ].join('\n');
  const bytes = encoder.encode(csvContent);
  return {
    id: 'sample-customers-csv',
    name: 'synthetic_customers_export.csv',
    mimeType: 'text/csv',
    bytes,
    originalSize: bytes.length,
    meta: { synthetic: true },
  };
}

export async function generateSamplePack(packId: SamplePackId): Promise<FileArtifact[]> {
  if (packId === 'images') {
    return Promise.all([
      createEditorialPosterPng('Studio Poster 01.png', 'GRID 01', 'Architectural Series', {
        bg: '#F3F2EE',
        block: '#E4E1D7',
        accent: '#D44720',
        ink: '#18191B',
      }),
      createEditorialPosterPng('Product Shot 02.png', 'FORM 02', 'Industrial Hardware', {
        bg: '#EFECE5',
        block: '#D9E2EC',
        accent: '#1E5AA8',
        ink: '#18191B',
      }),
      createEditorialPosterPng('Editorial Cover 03.png', 'LOOM 03', 'Signal Typography', {
        bg: '#F4F1EA',
        block: '#DAE8E1',
        accent: '#1B7A54',
        ink: '#18191B',
      }),
    ]);
  }

  if (packId === 'mixed') {
    const [img, pdf] = await Promise.all([
      createEditorialPosterPng('Hero Banner.png', 'MIXED 01', 'Auto-Routed Image', {
        bg: '#F3F2EE',
        block: '#E4E1D7',
        accent: '#D44720',
        ink: '#18191B',
      }),
      createSamplePdf(
        'Board-Brief.pdf',
        'Auto-Routed PDF Brief',
        ['Routed down the PDF branch for local metadata stripping.'],
        'Internal Finance Desk'
      ),
    ]);
    return [img, pdf, createSampleCsvArtifact()];
  }

  if (packId === 'zip') {
    const zip = new JSZip();
    const csv = createSampleCsvArtifact();
    zip.file('exports/customers.csv', csv.bytes);
    zip.file(
      'logs/app.log',
      '2026-12-16 INFO Login from 192.168.10.55 user=admin@corp.io key=sk_live_abc1234567890xyz\n'
    );
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    return [
      {
        id: 'sample-dirty-zip',
        name: 'raw_export_bundle.zip',
        mimeType: 'application/zip',
        bytes,
        originalSize: bytes.length,
        meta: { synthetic: true },
      },
    ];
  }

  if (packId === 'pdfs') {
    return Promise.all([
      createSamplePdf(
        'Q4-Architecture-Brief.pdf',
        'Q4 Architecture Brief',
        [
          'This synthetic PDF carries hidden Author and Creator headers.',
          'Run Strip PDF Metadata or True Pixel Redaction locally in memory.',
          'Zero bytes leave your browser session.',
        ],
        'Sara Al-Mansoor <internal-draft>'
      ),
      createSamplePdf(
        'Security-Audit-Appendix.pdf',
        'Security Audit Appendix',
        [
          'Appendix document ready to merge sequentially into a single PDF deliverable.',
          'Stamp CONFIDENTIAL diagonally across every page before sharing externally.',
        ],
        'Ops Compliance Unit'
      ),
    ]);
  }

  if (packId === 'csv') {
    return [createSampleCsvArtifact()];
  }

  if (packId === 'urls') {
    const urlsText = [
      '# Synthetic QR Batch Links',
      'https://github.com/ahmedzotrix/byteloom',
      'https://ahmedzotrix.github.io/byteloom/',
      'https://github.com/ahmedzotrix',
    ].join('\n');
    const bytes = encoder.encode(urlsText);
    return [
      {
        id: 'sample-urls',
        name: 'campaign_links.txt',
        mimeType: 'text/plain',
        bytes,
        originalSize: bytes.length,
        meta: { synthetic: true },
      },
    ];
  }

  if (packId === 'markdown') {
    const mdText = [
      '# ByteLoom v3.0 — Engineering Release Brief',
      '',
      '> Compiled 100% locally in your browser with zero server round-trips.',
      '',
      '## Key Capabilities',
      '- **40 Client-Side Nodes** across Routing, Images/GIF, PDF.js, SQLite-WASM, OCR, Audio, Video, QR & Vaults.',
      '- **Self-Decrypting HTML Vaults** powered by WebCrypto `AES-256-GCM` + `PBKDF2`.',
      '- **True Bilingual Workbench** supporting English (LTR) and mirrored Arabic (RTL).',
      '',
      '| Metric | Guarantee |',
      '|---|---|',
      '| Outbound File Uploads | `0 B` |',
      '| Offline Support | Full PWA after load |',
      '| License | MIT Open Source |',
    ].join('\n');
    const bytes = encoder.encode(mdText);
    return [
      {
        id: 'sample-md',
        name: 'release-brief.md',
        mimeType: 'text/markdown',
        bytes,
        originalSize: bytes.length,
        meta: { synthetic: true },
      },
    ];
  }

  if (packId === 'audio') {
    return [createSyntheticAudioWav()];
  }

  const envContent = [
    '# Synthetic Local Environment Sample',
    'APP_NAME=ByteLoomDemo',
    'API_ENDPOINT=https://internal.example.local/v3',
    'DATABASE_URL=postgres://demo_user:demo_secret@127.0.0.1:5432/app',
    'STRIPE_WEBHOOK_SECRET=whsec_synthetic_demo_only_not_real',
  ].join('\n');
  const bytes = encoder.encode(envContent);
  return [
    {
      id: 'sample-env',
      name: 'staging.env.txt',
      mimeType: 'text/plain',
      bytes,
      originalSize: bytes.length,
      meta: { synthetic: true },
    },
  ];
}
