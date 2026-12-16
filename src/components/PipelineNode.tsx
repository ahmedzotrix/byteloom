import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { AlertCircle, CheckCircle2, Loader2, PauseCircle } from 'lucide-react';
import { CATEGORY_META, NODE_MAP } from '../engine/registry';
import type { Locale, NodeExecutionReport, NodeTypeId } from '../engine/types';
import { formatBytes, formatDeltaPercent, ltr, UI_COPY } from '../i18n/translations';
import { IconGlyph } from './IconGlyph';

export interface FlowNodeData extends Record<string, unknown> {
  typeId: NodeTypeId;
  config: Record<string, string | number | boolean>;
  disabled?: boolean;
  locale: Locale;
  report?: NodeExecutionReport;
}

export type ByteLoomFlowNode = Node<FlowNodeData, 'byteloom'>;

function summarizeConfig(
  typeId: NodeTypeId,
  config: Record<string, string | number | boolean>,
  locale: Locale
): string {
  const ar = locale === 'ar';
  switch (typeId) {
    case 'input-files':
      return config.filterExt
        ? ltr(`*.${String(config.filterExt)}`)
        : ar
          ? 'كل الملفات'
          : 'All files';
    case 'image-resize':
      return ltr(`≤ ${config.maxWidth}×${config.maxHeight} px`);
    case 'image-convert': {
      const fmt = String(config.format || 'image/webp').replace('image/', '').toUpperCase();
      return ar
        ? `${ltr(`${fmt} · ${config.quality}%`)} · مسح ${ltr('EXIF')}`
        : `${fmt} · ${config.quality}% · Strip EXIF`;
    }
    case 'image-watermark':
      return `${ltr(`"${String(config.text || '').slice(0, 16)}"`)} · ${ltr(`${config.opacity}%`)}`;
    case 'image-crop-pad':
      return ltr(`${String(config.aspectRatio || '1:1')} · ${String(config.fitMode || 'cover')}`);
    case 'image-collage':
      return ar
        ? `${ltr(`${config.columns}×`)} · ${ltr(String(config.outputName || 'sheet.png'))}`
        : `${config.columns}-col · ${String(config.outputName || 'sheet.png')}`;
    case 'image-filter':
      return ltr(`${String(config.filter)} · ${config.rotate}°`);
    case 'pdf-merge':
      return ltr(String(config.outputName || 'merged.pdf'));
    case 'pdf-extract':
      return ar ? `صفحات ${ltr(String(config.pages || '1'))}` : `Pages ${String(config.pages || '1')}`;
    case 'pdf-split-pages':
      return ar ? `تفكيك ≤ ${ltr(String(config.maxPages || 25))} صفحة` : `Burst ≤ ${String(config.maxPages || 25)} pages`;
    case 'pdf-strip-meta':
      return ar
        ? config.clearDates
          ? 'مسح البيانات والتواريخ'
          : 'مسح البيانات'
        : config.clearDates
          ? 'Wipe headers + dates'
          : 'Wipe headers';
    case 'pdf-watermark':
      return ltr(`"${String(config.text || 'CONFIDENTIAL').slice(0, 18)}"`);
    case 'images-to-pdf':
      return ltr(`${String(config.outputName || 'portfolio.pdf')} · A4`);
    case 'csv-to-json':
      return ar
        ? config.prettyPrint
          ? `${ltr('JSON')} منسّق`
          : `${ltr('JSON')} مضغوط`
        : config.prettyPrint
          ? 'Pretty JSON'
          : 'Compact JSON';
    case 'json-to-csv':
      return config.delimiter === '\t' ? 'TSV (Tab)' : `CSV (${String(config.delimiter || ',')})`;
    case 'json-format-query':
      return config.queryPath
        ? ltr(`${String(config.mode)} · ${String(config.queryPath)}`)
        : ltr(`${String(config.mode)}${config.sortKeys ? ' · sorted' : ''}`);
    case 'data-dedupe-filter':
      return config.dedupeColumn
        ? ar
          ? `فريد حسب ${ltr(String(config.dedupeColumn))}`
          : `Unique by ${String(config.dedupeColumn)}`
        : ar
          ? 'صفوف فريدة'
          : 'Unique rows';
    case 'diff-compare':
      return ar ? 'مقارنة سطرية (Unified)' : 'Line-by-line Unified Diff';
    case 'pii-redact':
      return ar ? `الوضع: ${ltr(String(config.mode || 'mask'))}` : `Mode: ${String(config.mode || 'mask')}`;
    case 'file-forensics':
      return ar ? 'البصمة الثنائية + الإنتروبيا' : 'Magic bytes + Entropy + SHA';
    case 'self-decrypt-html':
      return ltr(`AES-256 · ${String(config.outputName || 'vault.html')}`);
    case 'qr-generate':
      return ltr(`QR ${String(config.format || 'png').toUpperCase()} · EC-${String(config.errorCorrection || 'M')}`);
    case 'markdown-to-html':
      return ltr(`HTML · ${String(config.theme || 'swiss')}`);
    case 'audio-transform':
      return ltr(`WAV · ${config.normalize ? '-1 dB' : 'raw'}${config.mono ? ' · Mono' : ''}`);
    case 'text-encode':
      return ltr(`${String(config.direction)} · ${String(config.codec).toUpperCase()}`);
    case 'text-regex':
      return ltr(`/${String(config.pattern || '').slice(0, 16)}/${String(config.flags || 'gm')}`);
    case 'crypto-hash':
      return ltr(String(config.algorithm || 'SHA-256'));
    case 'crypto-aes':
      return ltr(`${String(config.mode)} · AES-256-GCM`);
    case 'batch-rename':
      return ltr(String(config.pattern || '{name}_{index}.{ext}'));
    case 'output-export':
      return config.bundleAsZip
        ? ltr(`ZIP · ${String(config.zipName || 'output.zip')}`)
        : ar
          ? 'ملفات منفردة'
          : 'Individual files';
    default:
      return '';
  }
}

export function PipelineNode({ data, selected }: NodeProps<ByteLoomFlowNode>) {
  const def = NODE_MAP[data.typeId];
  if (!def) return null;

  const cat = CATEGORY_META[def.category];
  const locale = data.locale;
  const t = UI_COPY[locale];
  const report = data.report;
  const isRtl = locale === 'ar';

  const targetPos = isRtl ? Position.Right : Position.Left;
  const sourcePos = isRtl ? Position.Left : Position.Right;

  const status = data.disabled ? 'skipped' : report?.status ?? 'idle';
  const summaryLine = summarizeConfig(data.typeId, data.config, locale);

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`bl-node ${selected ? 'is-selected' : ''} ${data.disabled ? 'is-disabled' : ''} ${
        status === 'running' ? 'is-running' : ''
      } ${status === 'error' ? 'is-error' : ''}`}
    >
      {def.hasInput && <Handle type="target" position={targetPos} className="bl-handle" />}
      {def.hasOutput && <Handle type="source" position={sourcePos} className="bl-handle" />}

      {/* Node Header */}
      <div className="px-3 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-6 h-6 rounded flex items-center justify-center shrink-0"
            style={{ color: cat.colorVar, background: 'var(--surface-subtle)' }}
          >
            <IconGlyph name={def.icon} size={13} />
          </span>
          <span className="text-[12.5px] font-semibold text-[var(--ink-primary)] truncate">
            {def.label[locale]}
          </span>
        </div>

        <div className="shrink-0 flex items-center" title={status}>
          {status === 'running' && (
            <Loader2 size={14} className="animate-spin text-[var(--accent)]" aria-label={t.statusRunning} />
          )}
          {status === 'done' && (
            <CheckCircle2 size={14} className="text-[var(--success)]" aria-label={t.statusDone} />
          )}
          {status === 'skipped' && (
            <PauseCircle size={14} className="text-[var(--ink-muted)]" aria-label={t.statusSkipped} />
          )}
          {status === 'error' && (
            <AlertCircle size={14} className="text-[var(--danger)]" aria-label={t.statusError} />
          )}
          {status === 'idle' && (
            <span
              className="w-2 h-2 rounded-full"
              style={{ background: cat.colorVar, opacity: 0.7 }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {/* Parameter Spec Row */}
      <div className="px-3 py-2 text-[11.5px] text-[var(--ink-secondary)]">
        <div className="mono truncate">{summaryLine}</div>
      </div>

      {/* Live Telemetry Footer (Signature Move) */}
      {report && status !== 'idle' && (
        <div
          dir="ltr"
          className="px-3 py-1.5 border-t border-[var(--border-hairline)] bg-[var(--surface-subtle)] rounded-b-[7px] flex items-center justify-between gap-2 text-[10.5px] mono"
        >
          {status === 'error' ? (
            <span className="text-[var(--danger)] truncate">{report.error || t.statusError}</span>
          ) : status === 'skipped' ? (
            <span className="text-[var(--ink-muted)]">{t.statusSkipped}</span>
          ) : (
            <>
              <span className="text-[var(--ink-secondary)] truncate">
                {report.outputCount}f · {formatBytes(report.outputBytes)}
                {report.inputBytes > 0 && report.outputBytes !== report.inputBytes && (
                  <span
                    className={
                      report.outputBytes < report.inputBytes
                        ? 'text-[var(--success)] font-semibold ms-1'
                        : 'text-[var(--ink-muted)] ms-1'
                    }
                  >
                    ({formatDeltaPercent(report.inputBytes, report.outputBytes)})
                  </span>
                )}
              </span>
              <span className="text-[var(--ink-muted)] shrink-0">{report.durationMs} ms</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
