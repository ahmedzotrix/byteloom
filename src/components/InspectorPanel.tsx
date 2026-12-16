import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  AudioLines,
  Check,
  Copy,
  CopyPlus,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileArchive,
  FileLock2,
  FileText,
  PauseCircle,
  PlayCircle,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { CATEGORY_META, NODE_MAP } from '../engine/registry';
import type {
  FileArtifact,
  Locale,
  NodeExecutionReport,
  PipelineNodeRecord,
  PipelineRunResult,
} from '../engine/types';
import { formatBytes, formatDeltaPercent, UI_COPY } from '../i18n/translations';
import { IconGlyph } from './IconGlyph';

interface InspectorPanelProps {
  locale: Locale;
  isOpenMobile: boolean;
  selectedNode: PipelineNodeRecord | null;
  allNodes: PipelineNodeRecord[];
  report: NodeExecutionReport | null;
  runResult: PipelineRunResult | null;
  sourceFiles: FileArtifact[];
  activeTab: 'config' | 'output' | 'waterfall';
  onTabChange: (tab: 'config' | 'output' | 'waterfall') => void;
  onSelectNode: (nodeId: string) => void;
  onCloseMobile: () => void;
  onUpdateConfig: (nodeId: string, key: string, value: string | number | boolean) => void;
  onToggleDisabled: (nodeId: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onDownloadArtifact: (artifact: FileArtifact) => void;
}

function ImageComparePreview({
  beforeFile,
  afterFile,
  beforeLabel,
  afterLabel,
}: {
  beforeFile?: FileArtifact;
  afterFile: FileArtifact;
  beforeLabel: string;
  afterLabel: string;
}) {
  const [split, setSplit] = useState(50);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);
  const [beforeUrl, setBeforeUrl] = useState<string | null>(null);

  useEffect(() => {
    const nextAfter = URL.createObjectURL(
      new Blob([new Uint8Array(afterFile.bytes)], { type: afterFile.mimeType })
    );
    setAfterUrl(nextAfter);
    return () => URL.revokeObjectURL(nextAfter);
  }, [afterFile]);

  useEffect(() => {
    if (!beforeFile || !beforeFile.mimeType.startsWith('image/')) {
      setBeforeUrl(null);
      return;
    }
    const nextBefore = URL.createObjectURL(
      new Blob([new Uint8Array(beforeFile.bytes)], { type: beforeFile.mimeType })
    );
    setBeforeUrl(nextBefore);
    return () => URL.revokeObjectURL(nextBefore);
  }, [beforeFile]);

  return (
    <div className="space-y-2">
      <div
        dir="ltr"
        className={`relative w-full aspect-[16/10] rounded-md overflow-hidden border border-[var(--border-hairline)] select-none ${
          afterFile.meta?.transparentCutout ? 'bl-checker' : 'bg-[var(--surface-subtle)]'
        }`}
      >
        {afterUrl && (
          <img
            src={afterUrl}
            alt={afterFile.name}
            className="absolute inset-0 w-full h-full object-contain"
          />
        )}
        {beforeUrl && beforeFile && (
          <>
            <img
              src={beforeUrl}
              alt={beforeFile.name || 'Original'}
              className="absolute inset-0 w-full h-full object-contain"
              style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[var(--accent)] pointer-events-none"
              style={{ left: `${split}%` }}
            />
            <span
              dir="auto"
              className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#18191B]/85 text-[#F5F4F0] text-[10px] font-medium inline-flex items-center gap-1"
            >
              <span>{beforeLabel}</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="mono">
                {formatBytes(beforeFile.bytes.length)}
              </span>
            </span>
          </>
        )}
        <span
          dir="auto"
          className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[var(--accent)] text-white text-[10px] font-medium inline-flex items-center gap-1"
        >
          <span>{afterLabel}</span>
          <span aria-hidden="true">·</span>
          <span dir="ltr" className="mono">
            {formatBytes(afterFile.bytes.length)}
          </span>
        </span>
      </div>

      {beforeUrl && (
        <input
          type="range"
          min={5}
          max={95}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Compare before and after"
          className="bl-range"
        />
      )}
    </div>
  );
}

function TextArtifactPreview({ artifact }: { artifact: FileArtifact }) {
  const [copied, setCopied] = useState(false);
  const text = useMemo(() => {
    const raw = new TextDecoder('utf-8', { fatal: false }).decode(artifact.bytes);
    return raw.length > 6000 ? `${raw.slice(0, 6000)}\n… (truncated preview)` : raw;
  }, [artifact]);
  const isDiff = artifact.mimeType === 'text/x-diff' || artifact.name.endsWith('.diff');

  return (
    <div className="border border-[var(--border-hairline)] rounded-md overflow-hidden bg-[var(--surface-elevated)]">
      <div
        dir="ltr"
        className="px-2.5 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] flex items-center justify-between text-[11px] mono text-[var(--ink-secondary)]"
      >
        <span className="truncate">{artifact.name}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex items-center gap-1 text-[var(--ink-primary)] hover:text-[var(--accent-text)] cursor-pointer"
          aria-label="Copy text"
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
        </button>
      </div>
      {isDiff ? (
        <div dir="ltr" className="max-h-[240px] overflow-auto mono text-[11px] leading-relaxed">
          {text.split('\n').map((line, i) => {
            const bg = line.startsWith('+ ')
              ? 'bg-[var(--diff-add-bg)] text-[var(--diff-add-ink)]'
              : line.startsWith('- ')
                ? 'bg-[var(--diff-del-bg)] text-[var(--diff-del-ink)]'
                : 'text-[var(--ink-primary)]';
            return (
              <div key={i} className={`px-2.5 py-0.5 whitespace-pre-wrap break-all ${bg}`}>
                {line || ' '}
              </div>
            );
          })}
        </div>
      ) : (
        <pre
          dir="ltr"
          className="m-0 p-2.5 text-[11px] leading-relaxed mono text-[var(--ink-primary)] overflow-auto max-h-[240px] whitespace-pre-wrap break-words"
        >
          {text}
        </pre>
      )}
    </div>
  );
}

function AudioWaveformPreview({ artifact, label }: { artifact: FileArtifact; label: string }) {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    const next = URL.createObjectURL(
      new Blob([new Uint8Array(artifact.bytes)], { type: artifact.mimeType || 'audio/wav' })
    );
    setAudioUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [artifact]);

  const bars = useMemo(() => {
    const raw = String(artifact.meta?.peaks || '');
    if (!raw) return [20, 45, 72, 60, 88, 52, 34, 65, 92, 48, 30, 55];
    return raw.split(',').map((n) => Math.max(8, Math.min(100, Number(n) || 12)));
  }, [artifact.meta?.peaks]);

  return (
    <div className="p-3 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
          <AudioLines size={14} className="text-[var(--cat-media)]" aria-hidden="true" />
          <span>{label}</span>
        </div>
        <span dir="ltr" className="mono text-[10.5px] text-[var(--ink-muted)]">
          {artifact.meta?.durationSec ? `${artifact.meta.durationSec}s` : ''}
          {artifact.meta?.sampleRate ? ` · ${artifact.meta.sampleRate} Hz` : ''}
        </span>
      </div>

      {/* Deterministic Peak Waveform Bars */}
      <div
        dir="ltr"
        className="h-14 px-2 py-1.5 rounded bg-[var(--surface-subtle)] flex items-end gap-[2px]"
        aria-hidden="true"
      >
        {bars.map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-[1px] bg-[var(--cat-media)]"
            style={{ height: `${h}%`, opacity: 0.75 + (h / 400) }}
          />
        ))}
      </div>

      {audioUrl && <audio controls src={audioUrl} className="w-full h-9" />}
    </div>
  );
}

function HtmlLivePreviewCard({
  artifact,
  openLabel,
  locale,
}: {
  artifact: FileArtifact;
  openLabel: string;
  locale: Locale;
}) {
  const isVault = Boolean(artifact.meta?.selfDecrypting);
  return (
    <div className="p-3 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] space-y-2.5">
      <div className="flex items-start gap-2.5">
        {isVault ? (
          <FileLock2 size={18} className="text-[var(--accent-text)] shrink-0 mt-0.5" />
        ) : (
          <FileText size={18} className="text-[var(--cat-media)] shrink-0 mt-0.5" />
        )}
        <div className="min-w-0">
          <div dir="ltr" className="text-[12.5px] font-semibold truncate text-[var(--ink-primary)]">
            {artifact.name}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
            {isVault
              ? locale === 'ar'
                ? `خزنة مشفرة بـ AES-256-GCM تضم ${String(artifact.meta?.sealedFiles ?? 1)} ملفات — تعمل بدون إنترنت`
                : `Offline AES-256-GCM Vault sealing ${String(artifact.meta?.sealedFiles ?? 1)} file(s)`
              : locale === 'ar'
                ? 'مستند HTML مستقل جاهز للطباعة والمشاركة'
                : 'Self-contained print-ready HTML document'}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          const url = URL.createObjectURL(
            new Blob([new Uint8Array(artifact.bytes)], { type: 'text/html' })
          );
          window.open(url, '_blank', 'noopener,noreferrer');
          window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        }}
        className="w-full h-8 rounded border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
      >
        <ExternalLink size={13} aria-hidden="true" />
        <span>{openLabel}</span>
      </button>
    </div>
  );
}

export function InspectorPanel({
  locale,
  isOpenMobile,
  selectedNode,
  allNodes,
  report,
  runResult,
  sourceFiles,
  activeTab,
  onTabChange,
  onSelectNode,
  onCloseMobile,
  onUpdateConfig,
  onToggleDisabled,
  onDuplicateNode,
  onDeleteNode,
  onDownloadArtifact,
}: InspectorPanelProps) {
  const t = UI_COPY[locale];
  const [selectedArtifactIdx, setSelectedArtifactIdx] = useState(0);
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedArtifactIdx(0);
  }, [selectedNode?.id, report?.artifacts.length]);

  const def = selectedNode ? NODE_MAP[selectedNode.typeId] : null;
  const cat = def ? CATEGORY_META[def.category] : null;
  const artifacts = report?.artifacts ?? [];
  const activeArtifact = artifacts[selectedArtifactIdx] ?? artifacts[0] ?? null;

  const matchedOriginal = useMemo(() => {
    if (!activeArtifact) return undefined;
    const stem = activeArtifact.name.replace(/\.[^.]+$/, '').toLowerCase();
    return (
      sourceFiles.find((f) => f.id === activeArtifact.id) ||
      sourceFiles.find((f) => f.name.replace(/\.[^.]+$/, '').toLowerCase() === stem) ||
      sourceFiles[selectedArtifactIdx]
    );
  }, [activeArtifact, sourceFiles, selectedArtifactIdx]);

  const isHtmlArtifact =
    activeArtifact &&
    (activeArtifact.mimeType === 'text/html' || activeArtifact.name.toLowerCase().endsWith('.html'));

  const isTextPreviewable =
    activeArtifact &&
    !isHtmlArtifact &&
    (activeArtifact.mimeType.startsWith('text/') ||
      activeArtifact.mimeType.includes('json') ||
      activeArtifact.mimeType.includes('csv') ||
      activeArtifact.name.endsWith('.blenc') ||
      activeArtifact.name.endsWith('.diff') ||
      activeArtifact.name.endsWith('.txt'));

  return (
    <aside
      className={`bl-inspector ${isOpenMobile ? 'is-open' : 'is-closed'}`}
      aria-label={t.inspectorTitle}
    >
      {/* Inspector Header */}
      <div className="px-3.5 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {def && cat && (
            <span
              className="w-6 h-6 rounded flex items-center justify-center shrink-0"
              style={{ color: cat.colorVar, background: 'var(--surface-subtle)' }}
            >
              <IconGlyph name={def.icon} size={13} />
            </span>
          )}
          <h2 className="text-[12.5px] font-semibold text-[var(--ink-primary)] m-0 truncate">
            {def ? def.label[locale] : t.inspectorTitle}
          </h2>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden h-7 w-7 rounded inline-flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] cursor-pointer"
          aria-label="Close"
        >
          <X size={15} />
        </button>
      </div>

      {!selectedNode || !def ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <p className="text-[13px] font-semibold text-[var(--ink-primary)] m-0 mb-1.5">
            {t.noNodeSelected}
          </p>
          <p className="text-[12px] text-[var(--ink-muted)] m-0 max-w-[26ch] leading-relaxed">
            {t.noNodeSelectedDesc}
          </p>
        </div>
      ) : (
        <>
          {/* Tabs (Settings | Output | Execution Waterfall) */}
          <div
            role="tablist"
            className="grid grid-cols-3 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'config'}
              onClick={() => onTabChange('config')}
              className={`h-7 rounded text-[11.5px] font-medium cursor-pointer transition-colors ${
                activeTab === 'config'
                  ? 'bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {t.nodeConfigTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'output'}
              onClick={() => onTabChange('output')}
              className={`h-7 rounded text-[11.5px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                activeTab === 'output'
                  ? 'bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <span>{t.nodeOutputTab}</span>
              {artifacts.length > 0 && (
                <span className="mono text-[10px] px-1 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold">
                  {artifacts.length}
                </span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'waterfall'}
              onClick={() => onTabChange('waterfall')}
              className={`h-7 rounded text-[11.5px] font-medium cursor-pointer transition-colors ${
                activeTab === 'waterfall'
                  ? 'bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {t.waterfallTab}
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-3.5">
            {activeTab === 'config' ? (
              <div className="flex flex-col min-h-full">
                <p className="text-[12px] text-[var(--ink-secondary)] leading-relaxed m-0 mb-3.5">
                  {def.shortDesc[locale]}
                </p>

                {/* Bypass Toggle Row */}
                <div className="mb-4 pb-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-[var(--ink-primary)]">
                    {selectedNode.disabled ? t.statusSkipped : t.enableNode}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleDisabled(selectedNode.id)}
                    className={`h-7 px-2.5 rounded border text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      selectedNode.disabled
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {selectedNode.disabled ? <PlayCircle size={13} /> : <PauseCircle size={13} />}
                    <span>{selectedNode.disabled ? t.enableNode : t.bypassNode}</span>
                  </button>
                </div>

                {/* Typed Parameter Controls */}
                <div className="space-y-4 flex-1">
                  {def.params.map((param) => {
                    const val = selectedNode.config[param.key] ?? def.defaultConfig[param.key];
                    const fieldId = `param-${selectedNode.id}-${param.key}`;

                    if (param.type === 'toggle') {
                      const checked = Boolean(val);
                      return (
                        <div key={param.key} className="flex items-center justify-between gap-3">
                          <label htmlFor={fieldId} className="text-[12.5px] font-medium text-[var(--ink-primary)] cursor-pointer">
                            {param.label[locale]}
                          </label>
                          <input
                            id={fieldId}
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => onUpdateConfig(selectedNode.id, param.key, e.target.checked)}
                            className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                          />
                        </div>
                      );
                    }

                    if (param.type === 'range') {
                      return (
                        <div key={param.key} className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label htmlFor={fieldId} className="text-[12px] font-medium text-[var(--ink-primary)]">
                              {param.label[locale]}
                            </label>
                            <span dir="ltr" className="mono text-[11.5px] font-semibold text-[var(--accent-text)]">
                              {String(val)}%
                            </span>
                          </div>
                          <input
                            id={fieldId}
                            type="range"
                            min={param.min}
                            max={param.max}
                            step={param.step}
                            value={Number(val)}
                            onChange={(e) => onUpdateConfig(selectedNode.id, param.key, Number(e.target.value))}
                            className="bl-range"
                          />
                        </div>
                      );
                    }

                    if (param.type === 'select' && param.options) {
                      return (
                        <div key={param.key} className="space-y-1.5">
                          <label htmlFor={fieldId} className="block text-[12px] font-medium text-[var(--ink-primary)]">
                            {param.label[locale]}
                          </label>
                          <select
                            id={fieldId}
                            value={String(val)}
                            onChange={(e) => onUpdateConfig(selectedNode.id, param.key, e.target.value)}
                            className="w-full h-8.5 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[12.5px] text-[var(--ink-primary)]"
                          >
                            {param.options.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label[locale]}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    }

                    if (param.type === 'password') {
                      const revealed = Boolean(revealedSecrets[fieldId]);
                      return (
                        <div key={param.key} className="space-y-1.5">
                          <label htmlFor={fieldId} className="block text-[12px] font-medium text-[var(--ink-primary)]">
                            {param.label[locale]}
                          </label>
                          <div className="relative">
                            <input
                              id={fieldId}
                              type={revealed ? 'text' : 'password'}
                              value={String(val ?? '')}
                              onChange={(e) => onUpdateConfig(selectedNode.id, param.key, e.target.value)}
                              className="w-full h-8.5 ps-2.5 pe-8 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[12.5px] mono text-[var(--ink-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedSecrets((s) => ({ ...s, [fieldId]: !s[fieldId] }))
                              }
                              className="absolute top-1/2 -translate-y-1/2 end-2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                              aria-label="Toggle visibility"
                            >
                              {revealed ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>
                          </div>
                          {param.helper && (
                            <p className="text-[11px] text-[var(--ink-muted)] m-0">{param.helper[locale]}</p>
                          )}
                        </div>
                      );
                    }

                    if (param.type === 'textarea') {
                      return (
                        <div key={param.key} className="space-y-1.5">
                          <label htmlFor={fieldId} className="block text-[12px] font-medium text-[var(--ink-primary)]">
                            {param.label[locale]}
                          </label>
                          <textarea
                            id={fieldId}
                            rows={4}
                            placeholder={param.placeholder}
                            value={String(val ?? '')}
                            onChange={(e) => onUpdateConfig(selectedNode.id, param.key, e.target.value)}
                            className="w-full p-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[12px] mono text-[var(--ink-primary)] leading-relaxed resize-y"
                          />
                          {param.helper && (
                            <p className="text-[11px] text-[var(--ink-muted)] m-0">{param.helper[locale]}</p>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div key={param.key} className="space-y-1.5">
                        <label htmlFor={fieldId} className="block text-[12px] font-medium text-[var(--ink-primary)]">
                          {param.label[locale]}
                        </label>
                        <input
                          id={fieldId}
                          type={param.type === 'number' ? 'number' : 'text'}
                          min={param.min}
                          max={param.max}
                          step={param.step}
                          placeholder={param.placeholder}
                          value={String(val ?? '')}
                          onChange={(e) =>
                            onUpdateConfig(
                              selectedNode.id,
                              param.key,
                              param.type === 'number' ? Number(e.target.value) : e.target.value
                            )
                          }
                          className="w-full h-8.5 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[12.5px] mono text-[var(--ink-primary)]"
                        />
                        {param.helper && (
                          <p className="text-[11px] text-[var(--ink-muted)] m-0">{param.helper[locale]}</p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Duplicate + Isolated Destructive Action */}
                {selectedNode.typeId !== 'input-files' && (
                  <div className="mt-10 pt-4 border-t border-[var(--border-hairline)] space-y-2">
                    <button
                      type="button"
                      onClick={() => onDuplicateNode(selectedNode.id)}
                      className="w-full h-8 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-subtle)] text-[var(--ink-primary)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <CopyPlus size={13} aria-hidden="true" />
                      <span>{t.duplicateNode}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNode(selectedNode.id)}
                      className="w-full h-8.5 rounded-md border border-[var(--border-hairline)] hover:border-[var(--danger)] hover:bg-[var(--danger-soft)] text-[var(--danger)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      <span>{t.deleteNode}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : activeTab === 'waterfall' ? (
              !runResult ? (
                <div className="py-10 text-center text-[12px] text-[var(--ink-muted)] leading-relaxed">
                  {t.runToSeeOutput}
                </div>
              ) : (
                <div className="space-y-3">
                  <div dir="ltr" className="p-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-between text-[11.5px] mono">
                    <span className="text-[var(--ink-secondary)]">
                      {runResult.order.length} nodes · {runResult.totalDurationMs} ms
                    </span>
                    {runResult.cacheHits > 0 && (
                      <span className="inline-flex items-center gap-1 text-[var(--success)] font-semibold">
                        <Zap size={11} />
                        <span>{runResult.cacheHits} cached</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {runResult.order.map((nid) => {
                      const rep = runResult.reports[nid];
                      const nodeRec = allNodes.find((n) => n.id === nid);
                      const ndef = nodeRec ? NODE_MAP[nodeRec.typeId] : null;
                      if (!rep || !ndef) return null;
                      const total = Math.max(1, runResult.totalDurationMs);
                      const leftPct = Math.min(92, (rep.startOffsetMs / total) * 100);
                      const widthPct = Math.max(4, Math.min(100 - leftPct, (rep.durationMs / total) * 100));

                      return (
                        <button
                          key={nid}
                          type="button"
                          onClick={() => {
                            onSelectNode(nid);
                            onTabChange('output');
                          }}
                          className={`w-full text-start p-2 rounded-md border cursor-pointer transition-colors ${
                            nid === selectedNode.id
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                              : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-subtle)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11.5px] mb-1.5">
                            <span className="font-medium text-[var(--ink-primary)] truncate">
                              {ndef.label[locale]}
                            </span>
                            <span dir="ltr" className="mono text-[10.5px] text-[var(--ink-muted)] shrink-0">
                              {rep.cached ? t.cachedTag : `${rep.durationMs} ms`}
                            </span>
                          </div>
                          <div dir="ltr" className="relative h-2 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                            <div
                              className="absolute top-0 bottom-0 rounded-full"
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                                background: rep.cached
                                  ? 'var(--success)'
                                  : rep.status === 'error'
                                    ? 'var(--danger)'
                                    : CATEGORY_META[ndef.category].colorVar,
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            ) : !report || report.status === 'idle' ? (
              <div className="py-10 text-center text-[12px] text-[var(--ink-muted)] leading-relaxed">
                {t.runToSeeOutput}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Telemetry Grid */}
                <div className="grid grid-cols-3 border border-[var(--border-hairline)] rounded-md divide-x rtl:divide-x-reverse divide-[var(--border-hairline)] bg-[var(--surface-elevated)]">
                  <div className="p-2 text-center">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                      {t.filesLabel}
                    </div>
                    <div dir="ltr" className="mono text-[13px] font-semibold text-[var(--ink-primary)]">
                      {report.inputCount} → {report.outputCount}
                    </div>
                  </div>
                  <div className="p-2 text-center">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                      {t.savedLabel}
                    </div>
                    <div
                      dir="ltr"
                      className={`mono text-[13px] font-semibold ${
                        report.outputBytes < report.inputBytes
                          ? 'text-[var(--success)]'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      {formatDeltaPercent(report.inputBytes, report.outputBytes)}
                    </div>
                  </div>
                  <div className="p-2 text-center">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                      {t.timeLabel}
                    </div>
                    <div dir="ltr" className="mono text-[13px] font-semibold text-[var(--ink-primary)]">
                      {report.durationMs} ms
                    </div>
                  </div>
                </div>

                {report.summary && (
                  <div className="text-[12px] text-[var(--ink-secondary)] px-2.5 py-2 rounded bg-[var(--surface-subtle)] mono">
                    {report.summary}
                  </div>
                )}

                {report.error && (
                  <div className="p-2.5 rounded border border-[var(--danger)] bg-[var(--danger-soft)] text-[12px] text-[var(--danger)] flex items-start gap-2">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                    <span>{report.error}</span>
                  </div>
                )}

                {report.warnings.length > 0 && (
                  <div className="p-2.5 rounded bg-[var(--warning-soft)] text-[11.5px] text-[var(--warning)] space-y-1">
                    <div className="font-semibold">{t.warningsLabel}</div>
                    {report.warnings.map((w, i) => (
                      <div key={i}>{w}</div>
                    ))}
                  </div>
                )}

                {/* Artifact Picker + Live Preview */}
                {artifacts.length > 0 && activeArtifact && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {artifacts.map((art, idx) => (
                        <button
                          key={`${art.id}-${idx}`}
                          type="button"
                          onClick={() => setSelectedArtifactIdx(idx)}
                          dir="ltr"
                          className={`px-2 py-1 rounded border text-[11px] mono max-w-full truncate cursor-pointer transition-colors ${
                            idx === selectedArtifactIdx
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                              : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          {art.name}
                        </button>
                      ))}
                    </div>

                    {/* Visual / Audio / HTML / Data Preview */}
                    {activeArtifact.mimeType.startsWith('image/') && (
                      <ImageComparePreview
                        beforeFile={matchedOriginal}
                        afterFile={activeArtifact}
                        beforeLabel={t.beforeLabel}
                        afterLabel={t.afterLabel}
                      />
                    )}

                    {activeArtifact.mimeType.startsWith('audio/') && (
                      <AudioWaveformPreview artifact={activeArtifact} label={t.audioPreviewLabel} />
                    )}

                    {isHtmlArtifact && (
                      <HtmlLivePreviewCard
                        artifact={activeArtifact}
                        openLabel={t.openHtmlTab}
                        locale={locale}
                      />
                    )}

                    {isTextPreviewable && <TextArtifactPreview artifact={activeArtifact} />}

                    {activeArtifact.mimeType === 'application/pdf' && (
                      <div className="p-3 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] space-y-2">
                        <div className="flex items-center gap-2">
                          <FileText size={16} className="text-[var(--cat-pdf)] shrink-0" />
                          <div className="min-w-0">
                            <div dir="ltr" className="text-[12.5px] font-semibold truncate">
                              {activeArtifact.name}
                            </div>
                            <div className="mono text-[11px] text-[var(--ink-muted)]">
                              <span dir="ltr">{formatBytes(activeArtifact.bytes.length)}</span>
                              {activeArtifact.meta?.pages
                                ? locale === 'ar'
                                  ? ` · ${activeArtifact.meta.pages} صفحة`
                                  : ` · ${activeArtifact.meta.pages} pages`
                                : ''}
                              {activeArtifact.meta?.metadataStripped
                                ? locale === 'ar'
                                  ? ' · تم مسح البيانات'
                                  : ' · Metadata wiped'
                                : ''}
                              {activeArtifact.meta?.stamped
                                ? locale === 'ar'
                                  ? ` · الختم: ${activeArtifact.meta.stamped}`
                                  : ` · Stamp: ${activeArtifact.meta.stamped}`
                                : ''}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeArtifact.mimeType === 'application/zip' && (
                      <div className="p-3 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] space-y-1.5">
                        <div className="flex items-center gap-2">
                          <FileArchive size={16} className="text-[var(--accent)] shrink-0" />
                          <div className="min-w-0">
                            <div dir="ltr" className="text-[12.5px] font-semibold truncate">
                              {activeArtifact.name}
                            </div>
                            <div className="mono text-[11px] text-[var(--ink-muted)]">
                              <span dir="ltr">{formatBytes(activeArtifact.bytes.length)}</span> ·{' '}
                              {locale === 'ar'
                                ? `${String(activeArtifact.meta?.bundledFiles ?? 0)} ملفات بالداخل`
                                : `${String(activeArtifact.meta?.bundledFiles ?? 0)} files inside`}
                            </div>
                          </div>
                        </div>
                        {activeArtifact.meta?.fileList && (
                          <div dir="ltr" className="text-[11px] mono text-[var(--ink-secondary)] pt-1 border-t border-[var(--border-hairline)] break-all">
                            {String(activeArtifact.meta.fileList)}
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onDownloadArtifact(activeArtifact)}
                      className="w-full h-8.5 rounded-md bg-[var(--ink-primary)] hover:opacity-90 text-[var(--surface-elevated)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
                    >
                      <Download size={13} aria-hidden="true" />
                      <span>
                        {t.downloadFile}{' '}
                        <span dir="ltr" className="mono font-normal opacity-80">
                          ({formatBytes(activeArtifact.bytes.length)})
                        </span>
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
