import Papa from 'papaparse';
import type { FileArtifact } from '../types';

const decoder = new TextDecoder('utf-8');
const encoder = new TextEncoder();

function isTextLike(file: FileArtifact): boolean {
  const name = file.name.toLowerCase();
  return (
    file.mimeType.startsWith('text/') ||
    file.mimeType.includes('json') ||
    file.mimeType.includes('csv') ||
    file.mimeType.includes('xml') ||
    /\.(csv|tsv|json|txt|md|log|env|yaml|yml|xml|sql|js|ts|html|css)$/i.test(name)
  );
}

function replaceExt(name: string, ext: string): string {
  const dot = name.lastIndexOf('.');
  return `${dot > 0 ? name.slice(0, dot) : name}.${ext}`;
}

export async function processCsvToJson(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const pretty = Boolean(config.prettyPrint ?? true);
  const dynamicTyping = Boolean(config.dynamicTyping ?? true);
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let totalRows = 0;

  for (const file of inputs) {
    if (!file.name.toLowerCase().endsWith('.csv') && !file.mimeType.includes('csv')) {
      out.push(file);
      warnings.push(`Skipped non-CSV: ${file.name}`);
      continue;
    }
    const text = decoder.decode(file.bytes);
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping,
    });
    totalRows += parsed.data.length;
    const json = JSON.stringify(parsed.data, null, pretty ? 2 : 0);
    out.push({
      ...file,
      name: replaceExt(file.name, 'json'),
      mimeType: 'application/json',
      bytes: encoder.encode(json),
      meta: { ...file.meta, rows: parsed.data.length },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Converted ${totalRows} rows → JSON`,
  };
}

export async function processJsonToCsv(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const delimiter = String(config.delimiter || ',');
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let totalRows = 0;

  for (const file of inputs) {
    if (!file.name.toLowerCase().endsWith('.json') && !file.mimeType.includes('json')) {
      out.push(file);
      warnings.push(`Skipped non-JSON: ${file.name}`);
      continue;
    }
    const raw = JSON.parse(decoder.decode(file.bytes));
    const arr = Array.isArray(raw) ? raw : [raw];
    totalRows += arr.length;
    const csv = Papa.unparse(arr, { delimiter });
    out.push({
      ...file,
      name: replaceExt(file.name, delimiter === '\t' ? 'tsv' : 'csv'),
      mimeType: 'text/csv',
      bytes: encoder.encode(csv),
      meta: { ...file.meta, rows: arr.length },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Serialized ${totalRows} records → CSV`,
  };
}

export async function processDataDedupeFilter(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const dedupeCol = String(config.dedupeColumn || '').trim();
  const filterCol = String(config.filterColumn || '').trim();
  const filterContains = String(config.filterContains || '').trim().toLowerCase();
  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let removedTotal = 0;
  let keptTotal = 0;

  for (const file of inputs) {
    const isCsv = file.name.toLowerCase().endsWith('.csv') || file.mimeType.includes('csv');
    const isJson = file.name.toLowerCase().endsWith('.json') || file.mimeType.includes('json');
    if (!isCsv && !isJson) {
      out.push(file);
      warnings.push(`Skipped non-table file: ${file.name}`);
      continue;
    }

    let rows: Record<string, unknown>[] = [];
    if (isCsv) {
      const parsed = Papa.parse<Record<string, unknown>>(decoder.decode(file.bytes), {
        header: true,
        skipEmptyLines: true,
      });
      rows = parsed.data;
    } else {
      const raw = JSON.parse(decoder.decode(file.bytes));
      rows = Array.isArray(raw) ? raw : [raw];
    }

    const beforeCount = rows.length;
    const seen = new Set<string>();
    const filtered: Record<string, unknown>[] = [];

    for (const row of rows) {
      if (filterCol && filterContains) {
        const val = String(row[filterCol] ?? '').toLowerCase();
        if (!val.includes(filterContains)) continue;
      }
      const key = dedupeCol
        ? String(row[dedupeCol] ?? '').trim().toLowerCase()
        : JSON.stringify(row);
      if (seen.has(key)) continue;
      seen.add(key);
      filtered.push(row);
    }

    removedTotal += beforeCount - filtered.length;
    keptTotal += filtered.length;

    const encoded = isCsv
      ? encoder.encode(Papa.unparse(filtered))
      : encoder.encode(JSON.stringify(filtered, null, 2));

    out.push({
      ...file,
      bytes: encoded,
      meta: {
        ...file.meta,
        rowsBefore: beforeCount,
        rowsAfter: filtered.length,
        rowsRemoved: beforeCount - filtered.length,
      },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Kept ${keptTotal} rows (removed ${removedTotal})`,
  };
}

function stableShortTag(input: string, prefix: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${prefix}_${(hash >>> 0).toString(16).padStart(8, '0').slice(0, 6)}`;
}

export async function processPiiRedact(
  inputs: FileArtifact[],
  config: Record<string, string | number | boolean>
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  const mode = String(config.mode || 'mask');
  const redactEmails = Boolean(config.redactEmails ?? true);
  const redactPhones = Boolean(config.redactPhones ?? true);
  const redactSecrets = Boolean(config.redactSecrets ?? true);
  const redactIps = Boolean(config.redactIps ?? true);

  const out: FileArtifact[] = [];
  const warnings: string[] = [];
  let totalHits = 0;

  for (const file of inputs) {
    if (!isTextLike(file)) {
      out.push(file);
      warnings.push(`Skipped binary file: ${file.name}`);
      continue;
    }

    let text = decoder.decode(file.bytes);
    let fileHits = 0;

    if (redactSecrets) {
      // JWT tokens
      text = text.replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, (m) => {
        fileHits += 1;
        if (mode === 'redact') return '[REDACTED_JWT]';
        if (mode === 'token') return stableShortTag(m, 'JWT');
        return `${m.slice(0, 8)}***${m.slice(-4)}`;
      });

      // API keys (sk_live_, ghp_, AKIA, AIza, Bearer tokens)
      text = text.replace(
        /\b(?:sk_live_[A-Za-z0-9]{10,}|sk_test_[A-Za-z0-9]{10,}|ghp_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,})\b/g,
        (m) => {
          fileHits += 1;
          if (mode === 'redact') return '[REDACTED_KEY]';
          if (mode === 'token') return stableShortTag(m, 'KEY');
          return `${m.slice(0, 6)}******${m.slice(-3)}`;
        }
      );
    }

    if (redactEmails) {
      text = text.replace(/\b([A-Za-z0-9._%+-]{1,64})@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g, (m, user: string, domain: string) => {
        fileHits += 1;
        if (mode === 'redact') return '[REDACTED_EMAIL]';
        if (mode === 'token') return `${stableShortTag(m, 'USR')}@redacted.local`;
        return `${user[0]}***@${domain}`;
      });
    }

    if (redactPhones) {
      // Credit card-like 16-digit groups
      text = text.replace(/\b(?:\d{4}[-\s]?){3}\d{4}\b/g, (m) => {
        fileHits += 1;
        if (mode === 'redact') return '[REDACTED_CARD]';
        if (mode === 'token') return stableShortTag(m, 'CARD');
        return `****-****-****-${m.replace(/\D/g, '').slice(-4)}`;
      });

      // International & local phone patterns
      text = text.replace(/(?:\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g, (m) => {
        fileHits += 1;
        if (mode === 'redact') return '[REDACTED_PHONE]';
        if (mode === 'token') return stableShortTag(m, 'TEL');
        const digits = m.replace(/\D/g, '');
        return `***-***-${digits.slice(-4)}`;
      });
    }

    if (redactIps) {
      text = text.replace(
        /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
        (m) => {
          fileHits += 1;
          if (mode === 'redact') return '[REDACTED_IP]';
          if (mode === 'token') return stableShortTag(m, 'IP');
          const parts = m.split('.');
          return `${parts[0]}.${parts[1]}.x.x`;
        }
      );
    }

    totalHits += fileHits;
    out.push({
      ...file,
      bytes: encoder.encode(text),
      meta: { ...file.meta, piiRedacted: fileHits },
    });
  }

  return {
    artifacts: out,
    warnings,
    summary: `Scrubbed ${totalHits} sensitive item${totalHits === 1 ? '' : 's'}`,
  };
}
