#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

function detectMagic(bytes) {
  const hex = Buffer.from(bytes.subarray(0, 12)).toString('hex');
  if (hex.startsWith('89504e470d0a1a0a')) return 'PNG Image';
  if (hex.startsWith('ffd8ff')) return 'JPEG Image';
  if (hex.startsWith('52494646') && hex.slice(16, 24) === '57454250') return 'WebP Image';
  if (hex.startsWith('52494646') && hex.slice(16, 24) === '57415645') return 'RIFF WAV Audio';
  if (hex.startsWith('25504446')) return 'PDF Document';
  if (hex.startsWith('504b0304')) return 'ZIP / Office Archive';
  if (hex.startsWith('47494638')) return 'GIF Animation';
  if (hex.startsWith('1f8b')) return 'GZIP Archive';
  return bytes.subarray(0, 512).includes(0) ? 'Binary Payload' : 'UTF-8 Text / Structured';
}

function shannonEntropy(bytes) {
  if (bytes.length === 0) return 0;
  const freq = new Array(256).fill(0);
  for (let i = 0; i < bytes.length; i++) freq[bytes[i]]++;
  let e = 0;
  for (let i = 0; i < 256; i++) {
    if (!freq[i]) continue;
    const p = freq[i] / bytes.length;
    e -= p * Math.log2(p);
  }
  return Number(e.toFixed(3));
}

function printHelp() {
  console.log(`ByteLoom v3.0 CLI Companion — Local File Forensics & Recipe Validator

Usage:
  byteloom inspect <file...>       Inspect magic bytes, Shannon entropy, and SHA-256 locally
  byteloom validate <recipe.json>  Validate a portable .byteloom.json pipeline graph & check for cycles
  byteloom --help                  Show this help message
`);
}

async function main() {
  const [, , cmd, ...rest] = process.argv;
  if (!cmd || cmd === '--help' || cmd === '-h') {
    printHelp();
    process.exit(0);
  }

  if (cmd === 'inspect') {
    if (rest.length === 0) {
      console.error('Error: pass at least one file path to inspect.');
      process.exit(1);
    }
    const report = [];
    for (const target of rest) {
      const abs = path.resolve(target);
      const buf = await fs.readFile(abs);
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      report.push({
        file: path.basename(abs),
        bytes: buf.length,
        detectedMagic: detectMagic(buf),
        entropyBitsPerByte: shannonEntropy(buf),
        sha256,
      });
    }
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  if (cmd === 'validate') {
    const file = rest[0];
    if (!file) {
      console.error('Error: pass a .byteloom.json recipe path to validate.');
      process.exit(1);
    }
    const raw = JSON.parse(await fs.readFile(path.resolve(file), 'utf8'));
    if (!raw || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
      console.error('Invalid recipe: missing nodes[] or edges[].');
      process.exit(1);
    }
    // Topological cycle check
    const deg = new Map();
    const adj = new Map();
    for (const n of raw.nodes) {
      if (n.typeId === 'note-card') continue;
      deg.set(n.id, 0);
      adj.set(n.id, []);
    }
    for (const e of raw.edges) {
      if (!deg.has(e.source) || !deg.has(e.target)) continue;
      adj.get(e.source).push(e.target);
      deg.set(e.target, deg.get(e.target) + 1);
    }
    const q = [...deg.entries()].filter(([, d]) => d === 0).map(([id]) => id);
    let visited = 0;
    while (q.length) {
      const id = q.shift();
      visited++;
      for (const nxt of adj.get(id)) {
        deg.set(nxt, deg.get(nxt) - 1);
        if (deg.get(nxt) === 0) q.push(nxt);
      }
    }
    if (visited !== deg.size) {
      console.error('Cycle detected in recipe graph!');
      process.exit(1);
    }
    console.log(
      JSON.stringify(
        {
          valid: true,
          title: raw.title || 'Untitled Recipe',
          nodes: raw.nodes.length,
          edges: raw.edges.length,
        },
        null,
        2
      )
    );
    return;
  }

  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
