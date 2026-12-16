import QRCode from 'qrcode';
import { marked } from 'marked';
import type { FileArtifact } from '../types';

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export async function processQrGenerate(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const format = String(config.format || 'svg');
  const fg = String(config.fgColor || '#18191B');
  const bg = String(config.bgColor || '#FAF9F6');
  const ec = (String(config.errorCorrection || 'M') as 'L' | 'M' | 'Q' | 'H');
  const perLine = Boolean(config.splitLines ?? true);

  const entries: Array<{ label: string; payload: string }> = [];
  for (const file of inputs) {
    const text = decoder.decode(file.bytes).trim();
    if (!text) continue;
    if (perLine) {
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'));
      lines.forEach((line, idx) => {
        const cleanSlug = line
          .replace(/^https?:\/\//i, '')
          .replace(/[^a-zA-Z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 26);
        entries.push({
          label: `${String(idx + 1).padStart(2, '0')}_${cleanSlug || 'qr'}`,
          payload: line,
        });
      });
    } else {
      entries.push({
        label: file.name.replace(/\.[^.]+$/, '') || 'qrcode',
        payload: text.slice(0, 1200),
      });
    }
  }

  const out: FileArtifact[] = [];
  for (const item of entries.slice(0, 50)) {
    if (format === 'png' && typeof document !== 'undefined') {
      const dataUrl = await QRCode.toDataURL(item.payload, {
        errorCorrectionLevel: ec,
        width: 512,
        margin: 2,
        color: { dark: fg, light: bg },
      });
      const b64 = dataUrl.split(',')[1] ?? '';
      const bytes = base64ToBytes(b64);
      out.push({
        id: `qr-${item.label}-${Date.now()}`,
        name: `${item.label}.png`,
        mimeType: 'image/png',
        bytes,
        originalSize: item.payload.length,
        meta: { qrPayload: item.payload, width: 512, height: 512 },
      });
    } else {
      const svg = await QRCode.toString(item.payload, {
        type: 'svg',
        errorCorrectionLevel: ec,
        margin: 2,
        color: { dark: fg, light: bg },
      });
      const bytes = encoder.encode(svg);
      out.push({
        id: `qr-${item.label}-${Date.now()}`,
        name: `${item.label}.svg`,
        mimeType: 'image/svg+xml',
        bytes,
        originalSize: item.payload.length,
        meta: { qrPayload: item.payload },
      });
    }
  }

  return {
    artifacts: out,
    warnings: entries.length > 50 ? ['Capped batch QR output at 50 entries for responsiveness.'] : [],
    summary: `Generated ${out.length} QR code${out.length === 1 ? '' : 's'} (${format.toUpperCase()})`,
  };
}

const MD_THEMES: Record<string, string> = {
  swiss: `body{background:#F3F2EE;color:#18191B;font-family:system-ui,-apple-system,sans-serif;line-height:1.7;margin:0;padding:48px 24px}main{max-width:740px;margin:0 auto;background:#FAF9F6;border:1px solid #DAD7CE;border-radius:10px;padding:44px}h1,h2,h3{letter-spacing:-0.02em;line-height:1.25}h1{border-bottom:2px solid #C8401B;padding-bottom:12px}code{font-family:ui-monospace,monospace;background:#ECEAE3;padding:2px 6px;border-radius:4px;font-size:.9em}pre{background:#18191B;color:#F5F4F0;padding:16px;border-radius:8px;overflow:auto}pre code{background:none;padding:0}blockquote{border-left:3px solid #C8401B;margin:16px 0;padding:4px 16px;color:#4B4D54}table{border-collapse:collapse;width:100%}th,td{border:1px solid #DAD7CE;padding:8px 12px;text-align:left}`,
  graphite: `body{background:#121315;color:#F2F0EB;font-family:system-ui,-apple-system,sans-serif;line-height:1.7;margin:0;padding:48px 24px}main{max-width:740px;margin:0 auto;background:#181A1D;border:1px solid #2E323A;border-radius:10px;padding:44px}h1{border-bottom:2px solid #C8401B;padding-bottom:12px}code{font-family:ui-monospace,monospace;background:#262A30;padding:2px 6px;border-radius:4px;font-size:.9em}pre{background:#0D0E10;color:#F2F0EB;padding:16px;border-radius:8px;overflow:auto}pre code{background:none;padding:0}blockquote{border-left:3px solid #F27D59;margin:16px 0;padding:4px 16px;color:#B9BCC4}table{border-collapse:collapse;width:100%}th,td{border:1px solid #2E323A;padding:8px 12px;text-align:left}`,
};

export async function processMarkdownToHtml(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const theme = String(config.theme || 'swiss');
  const title = String(config.documentTitle || '').trim();
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let converted = 0;

  for (const file of inputs) {
    const isMd = /\.(md|markdown|txt)$/i.test(file.name) || file.mimeType.includes('markdown') || file.mimeType.startsWith('text/');
    if (!isMd) {
      out.push(file);
      warnings.push(`Skipped non-Markdown file: ${file.name}`);
      continue;
    }

    const md = decoder.decode(file.bytes);
    const rendered = await marked.parse(md, { gfm: true });
    const docTitle = title || file.name.replace(/\.[^.]+$/, '');
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${docTitle.replace(/</g, '&lt;')}</title>
  <style>${MD_THEMES[theme] ?? MD_THEMES.swiss}</style>
</head>
<body>
  <main>${rendered}</main>
</body>
</html>`;
    const bytes = encoder.encode(html);
    converted += 1;
    out.push({
      ...file,
      name: `${file.name.replace(/\.[^.]+$/, '')}.html`,
      mimeType: 'text/html',
      bytes,
      meta: { ...file.meta, renderedFromMarkdown: true, style: theme },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Compiled ${converted} standalone HTML doc${converted === 1 ? '' : 's'}`,
  };
}

// --- Zero-Server Self-Decrypting Standalone HTML Vault ---

interface VaultManifestItem {
  name: string;
  mimeType: string;
  b64: string;
}

interface SealedHtmlPayload {
  v: 1;
  iter: number;
  salt: string;
  iv: string;
  ct: string;
  fileCount: number;
  title: string;
}

async function deriveVaultKey(passphrase: string, salt: Uint8Array, iterations = 120_000): Promise<CryptoKey> {
  const mat = await globalThis.crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return globalThis.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations, hash: 'SHA-256' },
    mat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function processSelfDecryptHtml(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const passphrase = String(config.passphrase || '');
  const vaultTitle = String(config.vaultTitle || 'Sealed Local Vault').trim() || 'Sealed Local Vault';
  const outputNameRaw = String(config.outputName || 'sealed-vault.html').trim() || 'sealed-vault.html';
  const outputName = outputNameRaw.toLowerCase().endsWith('.html') ? outputNameRaw : `${outputNameRaw}.html`;

  if (!passphrase) {
    throw new Error('Passphrase is required to seal a Self-Decrypting HTML Vault.');
  }
  if (inputs.length === 0) {
    return { artifacts: [], warnings: ['No files to seal into HTML vault.'], summary: '0 files' };
  }

  const manifest: VaultManifestItem[] = inputs.map((f) => ({
    name: f.name,
    mimeType: f.mimeType,
    b64: bytesToBase64(f.bytes),
  }));

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const iter = 120_000;
  const key = await deriveVaultKey(passphrase, salt, iter);
  const plainBytes = encoder.encode(JSON.stringify(manifest));
  const cipherBuf = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plainBytes);

  const payload: SealedHtmlPayload = {
    v: 1,
    iter,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf)),
    fileCount: inputs.length,
    title: vaultTitle,
  };

  const safeTitle = vaultTitle.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle} — ByteLoom Self-Decrypting Vault</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#131416;color:#F2F0EB;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;padding:24px}
.card{width:100%;max-width:520px;background:#181A1D;border:1px solid #2E323A;border-radius:12px;padding:28px}
.badge{display:inline-block;font-family:ui-monospace,monospace;font-size:11px;padding:4px 8px;border-radius:4px;background:#262A30;color:#86EFAC;margin-bottom:12px}
h1{margin:0 0 8px;font-size:22px;letter-spacing:-0.02em}
p{margin:0 0 20px;color:#B9BCC4;font-size:13.5px;line-height:1.55}
label{display:block;font-size:12px;font-weight:600;margin-bottom:6px;color:#F2F0EB}
input{width:100%;height:40px;padding:0 12px;border-radius:6px;border:1px solid #3E434D;background:#121315;color:#F2F0EB;font-family:ui-monospace,monospace;font-size:13px;margin-bottom:12px}
button{width:100%;height:40px;border:0;border-radius:6px;background:#C8401B;color:#fff;font-weight:600;font-size:13.5px;cursor:pointer}
button:hover{background:#A93414}
.err{color:#F87171;font-size:12.5px;margin-top:10px;display:none}
.list{margin-top:20px;display:flex;flex-direction:column;gap:8px}
.row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid #2E323A;border-radius:6px;background:#1F2226}
.fname{font-family:ui-monospace,monospace;font-size:12.5px;word-break:break-all}
.dl{width:auto;height:30px;padding:0 12px;font-size:12px;background:#F2F0EB;color:#141517}
.dl:hover{background:#DCD9D0}
</style>
</head>
<body>
<main class="card">
  <div class="badge">AES-256-GCM · PBKDF2 · 100% OFFLINE</div>
  <h1>${safeTitle}</h1>
  <p>This single file contains <strong>${inputs.length} encrypted file(s)</strong> sealed locally with ByteLoom. Enter the passphrase below to unlock and download — works completely offline with zero servers.</p>
  <form id="f">
    <label for="pw">Passphrase</label>
    <input id="pw" type="password" placeholder="Enter passphrase..." required autocomplete="off" />
    <button type="submit">Unlock Vault Locally</button>
    <div id="err" class="err"></div>
  </form>
  <div id="out" class="list"></div>
</main>
<script id="byteloom-vault-data" type="application/json">${JSON.stringify(payload)}</script>
<script>
(function(){
  const raw = JSON.parse(document.getElementById('byteloom-vault-data').textContent);
  const b64ToU8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  document.getElementById('f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('err');
    const out = document.getElementById('out');
    err.style.display = 'none';
    out.innerHTML = '';
    try {
      const pw = document.getElementById('pw').value;
      const mat = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({name:'PBKDF2',salt:b64ToU8(raw.salt),iterations:raw.iter,hash:'SHA-256'}, mat, {name:'AES-GCM',length:256}, false, ['decrypt']);
      const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:b64ToU8(raw.iv)}, key, b64ToU8(raw.ct));
      const files = JSON.parse(new TextDecoder().decode(plain));
      files.forEach((f) => {
        const bytes = b64ToU8(f.b64);
        const url = URL.createObjectURL(new Blob([bytes], {type: f.mimeType}));
        const row = document.createElement('div');
        row.className = 'row';
        const span = document.createElement('span');
        span.className = 'fname';
        span.textContent = f.name + ' (' + bytes.length + ' B)';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dl';
        btn.textContent = 'Download';
        btn.onclick = () => { const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); };
        row.append(span, btn);
        out.appendChild(row);
      });
    } catch {
      err.textContent = 'Decryption failed — check your passphrase.';
      err.style.display = 'block';
    }
  });
})();
</script>
</body>
</html>`;

  const bytes = encoder.encode(html);
  return {
    artifacts: [
      {
        id: `vault-html-${Date.now()}`,
        name: outputName,
        mimeType: 'text/html',
        bytes,
        originalSize: inputs.reduce((s, f) => s + f.originalSize, 0),
        meta: { sealedFiles: inputs.length, cipher: 'AES-256-GCM', selfDecrypting: true },
      },
    ],
    warnings: [],
    summary: `Sealed ${inputs.length} file${inputs.length === 1 ? '' : 's'} into offline ${outputName}`,
  };
}

/** Verifies & decrypts a ByteLoom Self-Decrypting HTML Vault (used in automated tests). */
export async function decryptSelfDecryptHtml(
  html: string,
  passphrase: string
): Promise<Array<{ name: string; mimeType: string; bytes: Uint8Array }>> {
  const match = html.match(/<script id="byteloom-vault-data" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('Vault data block not found');
  const raw = JSON.parse(match[1]) as SealedHtmlPayload;
  const key = await deriveVaultKey(passphrase, base64ToBytes(raw.salt), raw.iter);
  const plain = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(base64ToBytes(raw.iv)) },
    key,
    new Uint8Array(base64ToBytes(raw.ct))
  );
  const items = JSON.parse(decoder.decode(plain)) as VaultManifestItem[];
  return items.map((it) => ({
    name: it.name,
    mimeType: it.mimeType,
    bytes: base64ToBytes(it.b64),
  }));
}
