import type { FileArtifact } from '../types';

const decoder = new TextDecoder('utf-8');
const encoder = new TextEncoder();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, '');
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error('Invalid hexadecimal payload');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function processTextEncode(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const codec = String(config.codec || 'base64');
  const direction = String(config.direction || 'encode');
  const out: FileArtifact[] = [];

  for (const file of inputs) {
    let nextBytes: Uint8Array;
    let nextName = file.name;
    let nextMime = file.mimeType;

    if (codec === 'base64') {
      if (direction === 'encode') {
        nextBytes = encoder.encode(bytesToBase64(file.bytes));
        nextName = `${file.name}.b64.txt`;
        nextMime = 'text/plain';
      } else {
        nextBytes = base64ToBytes(decoder.decode(file.bytes));
        nextName = file.name.replace(/\.b64(\.txt)?$/i, '') || `${file.name}.decoded`;
      }
    } else if (codec === 'hex') {
      if (direction === 'encode') {
        nextBytes = encoder.encode(bytesToHex(file.bytes));
        nextName = `${file.name}.hex.txt`;
        nextMime = 'text/plain';
      } else {
        nextBytes = hexToBytes(decoder.decode(file.bytes));
        nextName = file.name.replace(/\.hex(\.txt)?$/i, '') || `${file.name}.decoded`;
      }
    } else {
      const text = decoder.decode(file.bytes);
      const transformed = direction === 'encode' ? encodeURIComponent(text) : decodeURIComponent(text);
      nextBytes = encoder.encode(transformed);
      nextMime = 'text/plain';
    }

    out.push({
      ...file,
      name: nextName,
      mimeType: nextMime,
      bytes: nextBytes,
    });
  }

  return {
    artifacts: out,
    warnings: [],
    summary: `${direction === 'encode' ? 'Encoded' : 'Decoded'} ${out.length} file${out.length === 1 ? '' : 's'} (${codec.toUpperCase()})`,
  };
}

export async function processTextRegex(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const pattern = String(config.pattern || '');
  const replacement = String(config.replacement ?? '');
  const flags = String(config.flags || 'gm').replace(/[^gimsuy]/g, '');

  if (!pattern) {
    return { artifacts: inputs, warnings: ['Empty regex pattern — passed through'], summary: 'No-op' };
  }

  const regex = new RegExp(pattern, flags);
  const out: FileArtifact[] = [];
  let matchesTotal = 0;

  for (const file of inputs) {
    const text = decoder.decode(file.bytes);
    const countRegex = new RegExp(pattern, flags.includes('g') ? flags : `${flags}g`);
    const found = text.match(countRegex);
    matchesTotal += found ? found.length : 0;
    const replaced = text.replace(regex, replacement);
    out.push({
      ...file,
      bytes: encoder.encode(replaced),
      meta: { ...file.meta, replacements: found ? found.length : 0 },
    });
  }

  return {
    artifacts: out,
    warnings: [],
    summary: `${matchesTotal} match${matchesTotal === 1 ? '' : 'es'} replaced`,
  };
}

export async function processCryptoHash(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const algorithm = String(config.algorithm || 'SHA-256') as 'SHA-256' | 'SHA-512';
  const mode = String(config.mode || 'append-manifest');
  const lines: string[] = [];
  const enriched: FileArtifact[] = [];

  for (const file of inputs) {
    const digestBuf = await globalThis.crypto.subtle.digest(algorithm, new Uint8Array(file.bytes));
    const hex = bytesToHex(new Uint8Array(digestBuf));
    lines.push(`${hex}  ${file.name}`);
    enriched.push({
      ...file,
      meta: { ...file.meta, [algorithm.toLowerCase()]: hex },
    });
  }

  const manifestExt = algorithm === 'SHA-512' ? 'sha512' : 'sha256';
  const manifestBytes = encoder.encode(`${lines.join('\n')}\n`);
  const manifestArtifact: FileArtifact = {
    id: `checksums-${Date.now()}`,
    name: `CHECKSUMS.${manifestExt}.txt`,
    mimeType: 'text/plain',
    bytes: manifestBytes,
    originalSize: manifestBytes.length,
    meta: { algorithm, entries: inputs.length },
  };

  return {
    artifacts: mode === 'manifest-only' ? [manifestArtifact] : [...enriched, manifestArtifact],
    warnings: [],
    summary: `Computed ${inputs.length} ${algorithm} digest${inputs.length === 1 ? '' : 's'}`,
  };
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: new Uint8Array(salt),
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

interface EncryptedEnvelope {
  format: 'byteloom-aes-gcm-v1';
  originalName: string;
  originalMime: string;
  salt: string;
  iv: string;
  ciphertext: string;
}

export async function processCryptoAes(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const mode = String(config.mode || 'encrypt');
  const passphrase = String(config.passphrase || '');
  if (!passphrase) {
    throw new Error('Passphrase is required for AES-256-GCM encryption/decryption.');
  }

  const out: FileArtifact[] = [];

  for (const file of inputs) {
    if (mode === 'encrypt') {
      const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
      const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveAesKey(passphrase, salt);
      const encrypted = await globalThis.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        new Uint8Array(file.bytes)
      );
      const envelope: EncryptedEnvelope = {
        format: 'byteloom-aes-gcm-v1',
        originalName: file.name,
        originalMime: file.mimeType,
        salt: bytesToBase64(salt),
        iv: bytesToBase64(iv),
        ciphertext: bytesToBase64(new Uint8Array(encrypted)),
      };
      const bytes = encoder.encode(JSON.stringify(envelope, null, 2));
      out.push({
        ...file,
        name: `${file.name}.blenc`,
        mimeType: 'application/json',
        bytes,
        meta: { ...file.meta, encrypted: 'AES-256-GCM' },
      });
    } else {
      const parsed = JSON.parse(decoder.decode(file.bytes)) as EncryptedEnvelope;
      if (parsed.format !== 'byteloom-aes-gcm-v1') {
        throw new Error(`Unsupported encrypted file format in ${file.name}`);
      }
      const salt = base64ToBytes(parsed.salt);
      const iv = base64ToBytes(parsed.iv);
      const ciphertext = base64ToBytes(parsed.ciphertext);
      const key = await deriveAesKey(passphrase, salt);
      const plainBuf = await globalThis.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: new Uint8Array(iv) },
        key,
        new Uint8Array(ciphertext)
      );
      out.push({
        ...file,
        name: parsed.originalName || file.name.replace(/\.blenc$/i, ''),
        mimeType: parsed.originalMime || 'application/octet-stream',
        bytes: new Uint8Array(plainBuf),
        meta: { ...file.meta, decrypted: true },
      });
    }
  }

  return {
    artifacts: out,
    warnings: [],
    summary: `${mode === 'encrypt' ? 'Encrypted' : 'Decrypted'} ${out.length} file${out.length === 1 ? '' : 's'} (AES-256-GCM)`,
  };
}
