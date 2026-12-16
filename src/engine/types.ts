export type Locale = 'en' | 'ar';
export type ThemeMode = 'light' | 'dark';

export type NodeCategory =
  | 'input'
  | 'routing'
  | 'image'
  | 'pdf'
  | 'data'
  | 'privacy'
  | 'crypto'
  | 'media'
  | 'output';

export type NodeTypeId =
  | 'input-files'
  | 'route-by-type'
  | 'route-by-rule'
  | 'note-card'
  | 'image-resize'
  | 'image-convert'
  | 'image-watermark'
  | 'image-filter'
  | 'image-crop-pad'
  | 'image-collage'
  | 'ai-remove-bg'
  | 'svg-optimize-raster'
  | 'images-to-gif'
  | 'pdf-merge'
  | 'pdf-extract'
  | 'pdf-split-pages'
  | 'pdf-watermark'
  | 'pdf-strip-meta'
  | 'pdf-to-images'
  | 'pdf-pixel-redact'
  | 'images-to-pdf'
  | 'csv-to-json'
  | 'json-to-csv'
  | 'json-format-query'
  | 'data-dedupe-filter'
  | 'sql-query-table'
  | 'diff-compare'
  | 'pii-redact'
  | 'file-forensics'
  | 'ocr-extract'
  | 'text-encode'
  | 'text-regex'
  | 'crypto-hash'
  | 'crypto-aes'
  | 'self-decrypt-html'
  | 'qr-generate'
  | 'markdown-to-html'
  | 'audio-transform'
  | 'video-extract-frames'
  | 'archive-unzip'
  | 'batch-rename'
  | 'output-export';

export interface FileArtifact {
  id: string;
  name: string;
  mimeType: string;
  bytes: Uint8Array;
  originalSize: number;
  meta?: Record<string, string | number | boolean>;
}

export interface OutputPortDef {
  id: string;
  label: Record<Locale, string>;
  colorVar?: string;
}

export type ParamControlType = 'text' | 'textarea' | 'number' | 'select' | 'toggle' | 'range' | 'password';

export interface ParamOption {
  value: string;
  label: Record<Locale, string>;
}

export interface NodeParamDef {
  key: string;
  type: ParamControlType;
  label: Record<Locale, string>;
  helper?: Record<Locale, string>;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  options?: ParamOption[];
  sensitive?: boolean;
}

export interface NodeDefinition {
  typeId: NodeTypeId;
  category: NodeCategory;
  icon: string;
  label: Record<Locale, string>;
  shortDesc: Record<Locale, string>;
  accepts: 'any' | 'image' | 'pdf' | 'data' | 'text' | 'audio' | 'video' | 'none';
  hasInput: boolean;
  hasOutput: boolean;
  outputPorts?: OutputPortDef[];
  isAnnotation?: boolean;
  wasmLazy?: boolean;
  defaultConfig: Record<string, string | number | boolean>;
  params: NodeParamDef[];
}

export type NodeRunStatus = 'idle' | 'running' | 'done' | 'skipped' | 'error';

export interface NodeExecutionReport {
  nodeId: string;
  status: NodeRunStatus;
  inputCount: number;
  outputCount: number;
  inputBytes: number;
  outputBytes: number;
  durationMs: number;
  startOffsetMs: number;
  progressPct?: number;
  cached?: boolean;
  summary?: string;
  warnings: string[];
  error?: string;
  artifacts: FileArtifact[];
  portArtifacts?: Record<string, FileArtifact[]>;
}

export interface PipelineNodeRecord {
  id: string;
  typeId: NodeTypeId;
  position: { x: number; y: number };
  config: Record<string, string | number | boolean>;
  disabled?: boolean;
}

export interface PipelineEdgeRecord {
  id: string;
  source: string;
  sourceHandle?: string;
  target: string;
}

export type SamplePackId = 'images' | 'pdfs' | 'csv' | 'secrets' | 'urls' | 'markdown' | 'audio' | 'mixed' | 'zip';

export type RecipeTag = 'images' | 'pdf' | 'privacy' | 'data' | 'crypto' | 'media' | 'routing';

export interface RecipeSchema {
  version: 1;
  id: string;
  tag: RecipeTag;
  name: Record<Locale, string>;
  description: Record<Locale, string>;
  samplePack: SamplePackId;
  nodes: PipelineNodeRecord[];
  edges: PipelineEdgeRecord[];
}

export interface PipelineRunResult {
  reports: Record<string, NodeExecutionReport>;
  finalArtifacts: FileArtifact[];
  totalInputBytes: number;
  totalOutputBytes: number;
  totalDurationMs: number;
  order: string[];
  cacheHits: number;
}

export interface ProcessorContext {
  signal?: AbortSignal;
  onProgress?: (pct: number) => void;
}

export interface ProcessorOutput {
  artifacts: FileArtifact[];
  portArtifacts?: Record<string, FileArtifact[]>;
  warnings: string[];
  summary: string;
}
