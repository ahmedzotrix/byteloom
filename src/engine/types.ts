export type Locale = 'en' | 'ar';
export type ThemeMode = 'light' | 'dark';

export type NodeCategory =
  | 'input'
  | 'image'
  | 'pdf'
  | 'data'
  | 'privacy'
  | 'crypto'
  | 'media'
  | 'output';

export type NodeTypeId =
  | 'input-files'
  | 'image-resize'
  | 'image-convert'
  | 'image-watermark'
  | 'image-filter'
  | 'image-crop-pad'
  | 'image-collage'
  | 'pdf-merge'
  | 'pdf-extract'
  | 'pdf-split-pages'
  | 'pdf-watermark'
  | 'pdf-strip-meta'
  | 'images-to-pdf'
  | 'csv-to-json'
  | 'json-to-csv'
  | 'json-format-query'
  | 'data-dedupe-filter'
  | 'diff-compare'
  | 'pii-redact'
  | 'file-forensics'
  | 'text-encode'
  | 'text-regex'
  | 'crypto-hash'
  | 'crypto-aes'
  | 'self-decrypt-html'
  | 'qr-generate'
  | 'markdown-to-html'
  | 'audio-transform'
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

export type ParamControlType = 'text' | 'number' | 'select' | 'toggle' | 'range' | 'password';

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
  accepts: 'any' | 'image' | 'pdf' | 'data' | 'text' | 'audio' | 'none';
  hasInput: boolean;
  hasOutput: boolean;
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
  summary?: string;
  warnings: string[];
  error?: string;
  artifacts: FileArtifact[];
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
  target: string;
}

export type SamplePackId = 'images' | 'pdfs' | 'csv' | 'secrets' | 'urls' | 'markdown' | 'audio';

export interface RecipeSchema {
  version: 1;
  id: string;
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
}
