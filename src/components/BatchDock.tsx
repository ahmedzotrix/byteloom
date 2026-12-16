import { useRef, useState } from 'react';
import { Download, FileText, FolderPlus, Sparkles, Trash2, X } from 'lucide-react';
import type { FileArtifact, Locale, PipelineRunResult } from '../engine/types';
import { formatBytes, formatDeltaPercent, UI_COPY } from '../i18n/translations';

interface BatchDockProps {
  locale: Locale;
  files: FileArtifact[];
  runResult: PipelineRunResult | null;
  onAddFiles: (fileList: FileList) => void;
  onRemoveFile: (id: string) => void;
  onClearFiles: () => void;
  onLoadSample: () => void;
  onDownloadPrimary: () => void;
}

export function BatchDock({
  locale,
  files,
  runResult,
  onAddFiles,
  onRemoveFile,
  onClearFiles,
  onLoadSample,
  onDownloadPrimary,
}: BatchDockProps) {
  const t = UI_COPY[locale];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const totalInputBytes = files.reduce((s, f) => s + f.bytes.length, 0);
  const hasSynthetic = files.some((f) => Boolean(f.meta?.synthetic));

  return (
    <section
      aria-label={t.batchInputTitle}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onAddFiles(e.dataTransfer.files);
        }
      }}
      className={`bl-dock transition-colors ${
        dragOver ? 'bg-[var(--accent-soft)] border-[var(--accent)]' : ''
      }`}
    >
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[12px] font-semibold text-[var(--ink-primary)]">
            {t.batchInputTitle}
          </span>
          <span
            dir="ltr"
            className="mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] text-[var(--ink-secondary)]"
          >
            {files.length} · {formatBytes(totalInputBytes)}
          </span>
          {hasSynthetic && (
            <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] font-medium">
              {t.syntheticTag}
            </span>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-7 px-2.5 rounded border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-subtle)] text-[11.5px] font-medium text-[var(--ink-primary)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FolderPlus size={13} aria-hidden="true" />
            <span>{t.addFiles}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddFiles(e.target.files);
              }
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={onLoadSample}
            className="h-7 px-2.5 rounded border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-subtle)] text-[11.5px] font-medium text-[var(--ink-secondary)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>{t.loadSample}</span>
          </button>

          {files.length > 0 && (
            <button
              type="button"
              onClick={onClearFiles}
              className="h-7 px-2 rounded text-[11.5px] text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Trash2 size={12} aria-hidden="true" />
              <span>{t.clearFiles}</span>
            </button>
          )}
        </div>

        {/* Live Run Summary + Instant Download */}
        {runResult && runResult.finalArtifacts.length > 0 && (
          <div className="flex items-center gap-2.5">
            <div dir="ltr" className="mono text-[11.5px] text-[var(--ink-secondary)] flex items-center gap-2">
              <span>
                {formatBytes(runResult.totalInputBytes)} → {formatBytes(runResult.totalOutputBytes)}
              </span>
              <span
                className={
                  runResult.totalOutputBytes <= runResult.totalInputBytes
                    ? 'text-[var(--success)] font-semibold'
                    : 'text-[var(--ink-muted)]'
                }
              >
                ({formatDeltaPercent(runResult.totalInputBytes, runResult.totalOutputBytes)})
              </span>
              <span className="text-[var(--ink-muted)]">· {runResult.totalDurationMs} ms</span>
            </div>

            <button
              type="button"
              onClick={onDownloadPrimary}
              className="h-7 px-3 rounded bg-[var(--ink-primary)] hover:opacity-90 text-[var(--surface-elevated)] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity"
            >
              <Download size={13} aria-hidden="true" />
              <span>
                {runResult.finalArtifacts.some((a) => a.mimeType === 'application/zip')
                  ? t.downloadZip
                  : t.downloadFile}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* File Chips Row or Drop Prompt */}
      {files.length === 0 ? (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-2.5 px-3 rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-start flex items-center justify-between gap-2 cursor-pointer transition-colors"
        >
          <div>
            <div className="text-[12px] font-medium text-[var(--ink-primary)]">{t.dropFilesPrompt}</div>
            <div className="text-[11px] text-[var(--ink-muted)]">{t.dropFilesSub}</div>
          </div>
        </button>
      ) : (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {files.map((file) => (
            <div
              key={file.id}
              className="h-7 px-2 rounded border border-[var(--border-hairline)] bg-[var(--surface-elevated)] inline-flex items-center gap-1.5 text-[11.5px] shrink-0 max-w-[240px]"
            >
              <FileText size={12} className="text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
              <span className="truncate text-[var(--ink-primary)]" dir="ltr">
                {file.name}
              </span>
              <span className="mono text-[10.5px] text-[var(--ink-muted)] shrink-0" dir="ltr">
                {formatBytes(file.bytes.length)}
              </span>
              <button
                type="button"
                onClick={() => onRemoveFile(file.id)}
                className="text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer p-0.5"
                aria-label={`Remove ${file.name}`}
              >
                <X size={11} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
