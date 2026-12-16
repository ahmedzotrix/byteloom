import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { AlertCircle, CheckCircle2, Loader2, PauseCircle, StickyNote, Zap } from 'lucide-react';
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
      return config.filterExt ? ltr(`*.${String(config.filterExt)}`) : ar ? 'كل الملفات' : 'All files';
    case 'route-by-type':
      return ar ? 'صور · PDF · بيانات · أخرى' : 'IMG · PDF · DATA · OTHER';
    case 'route-by-rule':
      return config.ruleType === 'size-gt' || config.ruleType === 'size-lt'
        ? ltr(`${config.ruleType === 'size-gt' ? '>' : '<'} ${config.sizeKb} KB`)
        : ltr(`${String(config.ruleType)}: ${String(config.pattern || '*').slice(0, 14)}`);
    case 'image-resize':
      return ltr(`≤ ${config.maxWidth}×${config.maxHeight} px`);
    case 'image-convert': {
      const fmt = String(config.format || 'image/webp').replace('image/', '').toUpperCase();
      return ar ? `${ltr(`${fmt} · ${config.quality}%`)} · مسح ${ltr('EXIF')}` : `${fmt} · ${config.quality}% · Strip EXIF`;
    }
    case 'ai-remove-bg':
      return ar
        ? `حساسية ${ltr(String(config.tolerance))} · شفاف`
        : `Tol ${config.tolerance} · ${String(config.format || 'image/png').replace('image/', '').toUpperCase()}`;
    case 'image-watermark':
      return `${ltr(`"${String(config.text || '').slice(0, 16)}"`)} · ${ltr(`${config.opacity}%`)}`;
    case 'image-crop-pad':
      return ltr(`${String(config.aspectRatio || '1:1')} · ${String(config.fitMode || 'cover')}`);
    case 'image-collage':
      return ar ? `${ltr(`${config.columns}×`)} · ${ltr(String(config.outputName || 'sheet.png'))}` : `${config.columns}-col · ${String(config.outputName || 'sheet.png')}`;
    case 'images-to-gif':
      return ltr(`GIF ${config.width}px · ${config.fps} fps`);
    case 'svg-optimize-raster':
      return config.mode === 'minify' ? (ar ? 'ضغط SVG' : 'Minify SVG') : ltr(`PNG ${config.scale}×`);
    case 'image-filter':
      return ltr(`${String(config.filter)} · ${config.rotate}°`);
    case 'pdf-merge':
      return ltr(String(config.outputName || 'merged.pdf'));
    case 'pdf-extract':
      return ar ? `صفحات ${ltr(String(config.pages || '1'))}` : `Pages ${String(config.pages || '1')}`;
    case 'pdf-split-pages':
      return ar ? `تفكيك ≤ ${ltr(String(config.maxPages || 25))} صفحة` : `Burst ≤ ${String(config.maxPages || 25)} pages`;
    case 'pdf-to-images':
      return ltr(`${String(config.format || 'image/png').replace('image/', '').toUpperCase()} · ${config.scale}×`);
    case 'pdf-pixel-redact':
      return ar ? `طمس بكسل (${ltr(String(config.zone))})` : `Raster redact (${String(config.zone)})`;
    case 'pdf-strip-meta':
      return ar ? (config.clearDates ? 'مسح البيانات والتواريخ' : 'مسح البيانات') : config.clearDates ? 'Wipe headers + dates' : 'Wipe headers';
    case 'pdf-watermark':
      return ltr(`"${String(config.text || 'CONFIDENTIAL').slice(0, 18)}"`);
    case 'images-to-pdf':
      return ltr(`${String(config.outputName || 'portfolio.pdf')} · A4`);
    case 'sql-query-table':
      return ltr(String(config.query || 'SELECT * FROM data').slice(0, 26));
    case 'csv-to-json':
      return ar ? (config.prettyPrint ? `${ltr('JSON')} منسّق` : `${ltr('JSON')} مضغوط`) : config.prettyPrint ? 'Pretty JSON' : 'Compact JSON';
    case 'json-to-csv':
      return config.delimiter === '\t' ? 'TSV (Tab)' : `CSV (${String(config.delimiter || ',')})`;
    case 'json-format-query':
      return config.queryPath ? ltr(`${String(config.mode)} · ${String(config.queryPath)}`) : ltr(`${String(config.mode)}${config.sortKeys ? ' · sorted' : ''}`);
    case 'data-dedupe-filter':
      return config.dedupeColumn ? (ar ? `فريد حسب ${ltr(String(config.dedupeColumn))}` : `Unique by ${String(config.dedupeColumn)}`) : ar ? 'صفوف فريدة' : 'Unique rows';
    case 'diff-compare':
      return ar ? 'مقارنة سطرية (Unified)' : 'Line-by-line Unified Diff';
    case 'pii-redact':
      return ar ? `الوضع: ${ltr(String(config.mode || 'mask'))}` : `Mode: ${String(config.mode || 'mask')}`;
    case 'ocr-extract':
      return ltr(`Tesseract · ${String(config.language || 'eng').toUpperCase()}`);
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
    case 'video-extract-frames':
      return ltr(`Every ${config.intervalSec}s · ≤${config.maxFrames}`);
    case 'text-encode':
      return ltr(`${String(config.direction)} · ${String(config.codec).toUpperCase()}`);
    case 'text-regex':
      return ltr(`/${String(config.pattern || '').slice(0, 16)}/${String(config.flags || 'gm')}`);
    case 'crypto-hash':
      return ltr(String(config.algorithm || 'SHA-256'));
    case 'crypto-aes':
      return ltr(`${String(config.mode)} · AES-256-GCM`);
    case 'archive-unzip':
      return ar ? (config.flattenPaths ? 'فك وتسطيح المسار' : 'فك أرشيف ZIP') : config.flattenPaths ? 'Unzip · flatten paths' : 'Unzip archive';
    case 'batch-rename':
      return ltr(String(config.pattern || '{name}_{index}.{ext}'));
    case 'output-export':
      return config.bundleAsZip ? ltr(`ZIP · ${String(config.zipName || 'output.zip')}`) : ar ? 'ملفات منفردة' : 'Individual files';
    default:
      return '';
  }
}

export function PipelineNode({ data, selected }: NodeProps<ByteLoomFlowNode>) {
  const def = NODE_MAP[data.typeId];
  if (!def) return null;

  const locale = data.locale;
  const isRtl = locale === 'ar';

  // Sticky Note Annotation Card
  if (def.isAnnotation) {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className={`bl-note-node p-3 ${selected ? 'is-selected' : ''}`}
      >
        <div className="flex items-center gap-1.5 mb-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
          <StickyNote size={13} className="text-[var(--cat-routing)] shrink-0" aria-hidden="true" />
          <span className="truncate">{String(data.config.title || def.label[locale])}</span>
        </div>
        <p className="text-[11.5px] leading-relaxed text-[var(--ink-secondary)] m-0 whitespace-pre-wrap">
          {String(data.config.body || '')}
        </p>
      </div>
    );
  }

  const cat = CATEGORY_META[def.category];
  const t = UI_COPY[locale];
  const report = data.report;

  const targetPos = isRtl ? Position.Right : Position.Left;
  const sourcePos = isRtl ? Position.Left : Position.Right;

  const status = data.disabled ? 'skipped' : report?.status ?? 'idle';
  const summaryLine = summarizeConfig(data.typeId, data.config, locale);
  const ports = def.outputPorts;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`bl-node ${selected ? 'is-selected' : ''} ${data.disabled ? 'is-disabled' : ''} ${
        status === 'running' ? 'is-running' : ''
      } ${status === 'error' ? 'is-error' : ''}`}
    >
      {def.hasInput && <Handle type="target" position={targetPos} className="bl-handle" />}

      {/* Single Output Port OR Named Multi-Output Router Ports */}
      {def.hasOutput && !ports && <Handle type="source" position={sourcePos} className="bl-handle" />}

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

        <div className="shrink-0 flex items-center gap-1" title={status}>
          {def.wasmLazy && (
            <span
              dir="ltr"
              className="mono text-[9px] px-1 py-0.5 rounded bg-[var(--surface-subtle)] text-[var(--ink-muted)] font-semibold"
            >
              WASM
            </span>
          )}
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

      {/* Multi-Port Router Rows OR Standard Parameter Spec Row */}
      {ports && ports.length > 0 ? (
        <div className="py-1 divide-y divide-[var(--border-hairline)]">
          {ports.map((port) => {
            const count = report?.portArtifacts?.[port.id]?.length;
            return (
              <div
                key={port.id}
                className="relative px-3 py-1.5 flex items-center justify-between text-[11.5px]"
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: port.colorVar || cat.colorVar }}
                  />
                  <span className="font-medium text-[var(--ink-primary)]">{port.label[locale]}</span>
                </div>
                {typeof count === 'number' && (
                  <span dir="ltr" className="mono text-[10.5px] text-[var(--ink-muted)] pe-1.5">
                    {count}f
                  </span>
                )}
                <Handle
                  type="source"
                  id={port.id}
                  position={sourcePos}
                  className="bl-handle"
                  style={{
                    top: '50%',
                    borderColor: port.colorVar || undefined,
                  }}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="px-3 py-2 text-[11.5px] text-[var(--ink-secondary)]">
          <div className="mono truncate">{summaryLine}</div>
        </div>
      )}

      {/* Live Progress Bar while executing */}
      {status === 'running' && (
        <div className="h-1 w-full bg-[var(--surface-subtle)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent)] transition-all duration-150"
            style={{ width: `${report?.progressPct ?? 35}%` }}
          />
        </div>
      )}

      {/* Live Telemetry Footer */}
      {report && status !== 'idle' && (
        <div
          dir="ltr"
          className="px-3 py-1.5 border-t border-[var(--border-hairline)] bg-[var(--surface-subtle)] rounded-b-[7px] flex items-center justify-between gap-2 text-[10.5px] mono"
        >
          {status === 'error' ? (
            <span className="text-[var(--danger)] truncate">{report.error || t.statusError}</span>
          ) : status === 'skipped' ? (
            <span className="text-[var(--ink-muted)]">{t.statusSkipped}</span>
          ) : status === 'running' ? (
            <span className="text-[var(--accent-text)] font-semibold">
              {t.statusRunning} · {report.progressPct ?? 0}%
            </span>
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
              {report.cached ? (
                <span className="inline-flex items-center gap-0.5 text-[var(--success)] font-semibold shrink-0">
                  <Zap size={10} />
                  <span>0 ms</span>
                </span>
              ) : (
                <span className="text-[var(--ink-muted)] shrink-0">{report.durationMs} ms</span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
