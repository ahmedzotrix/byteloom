import type {
  FileArtifact,
  NodeExecutionReport,
  PipelineEdgeRecord,
  PipelineNodeRecord,
  PipelineRunResult,
} from './types';
import {
  processImageConvert,
  processImageFilter,
  processImageResize,
  processImageWatermark,
} from './processors/imageProcessors';
import {
  processImagesToPdf,
  processPdfExtract,
  processPdfMerge,
  processPdfStripMeta,
  processPdfWatermark,
} from './processors/pdfProcessors';
import {
  processCsvToJson,
  processDataDedupeFilter,
  processJsonToCsv,
  processPiiRedact,
} from './processors/dataProcessors';
import {
  processCryptoAes,
  processCryptoHash,
  processTextEncode,
  processTextRegex,
} from './processors/cryptoProcessors';
import { processBatchRename, processOutputExport } from './processors/outputProcessors';
import {
  processAudioTransform,
  processImageCollage,
  processImageCropPad,
} from './processors/mediaV2Processors';
import {
  processMarkdownToHtml,
  processQrGenerate,
  processSelfDecryptHtml,
} from './processors/studioV2Processors';
import {
  processDiffCompare,
  processFileForensics,
  processJsonFormatQuery,
  processPdfSplitPages,
} from './processors/forensicsV2Processors';

function sumBytes(files: FileArtifact[]): number {
  return files.reduce((acc, f) => acc + f.bytes.length, 0);
}

function filterInputExtensions(
  files: FileArtifact[],
  filterExt: string
): { artifacts: FileArtifact[]; warnings: string[]; summary: string } {
  const exts = filterExt
    .split(',')
    .map((s) => s.trim().toLowerCase().replace(/^\./, ''))
    .filter(Boolean);

  if (exts.length === 0) {
    return {
      artifacts: files,
      warnings: [],
      summary: `${files.length} input file${files.length === 1 ? '' : 's'}`,
    };
  }

  const matched = files.filter((f) => {
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    return exts.includes(ext);
  });
  const skipped = files.length - matched.length;
  return {
    artifacts: matched,
    warnings: skipped > 0 ? [`Filtered out ${skipped} file(s) not matching ${exts.join(', ')}`] : [],
    summary: `${matched.length}/${files.length} matched (${exts.join(', ')})`,
  };
}

export function topologicalSort(
  nodes: PipelineNodeRecord[],
  edges: PipelineEdgeRecord[]
): string[] {
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const n of nodes) {
    inDegree.set(n.id, 0);
    adjacency.set(n.id, []);
  }

  for (const e of edges) {
    if (!inDegree.has(e.source) || !inDegree.has(e.target)) continue;
    adjacency.get(e.source)!.push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const n of nodes) {
    if ((inDegree.get(n.id) ?? 0) === 0) queue.push(n.id);
  }

  const order: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    order.push(id);
    for (const next of adjacency.get(id) ?? []) {
      const deg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, deg);
      if (deg === 0) queue.push(next);
    }
  }

  if (order.length !== nodes.length) {
    throw new Error('Cycle detected in pipeline graph. Disconnect the loop before running.');
  }

  return order;
}

/** Auto-arranges any DAG into crisp layered columns respecting LTR or RTL flow direction. */
export function computeAutoLayout(
  nodes: PipelineNodeRecord[],
  edges: PipelineEdgeRecord[],
  rtl: boolean
): PipelineNodeRecord[] {
  let order: string[];
  try {
    order = topologicalSort(nodes, edges);
  } catch {
    order = nodes.map((n) => n.id);
  }

  const layerOf = new Map<string, number>();
  const parentsOf = new Map<string, string[]>();
  for (const n of nodes) parentsOf.set(n.id, []);
  for (const e of edges) {
    if (parentsOf.has(e.target)) parentsOf.get(e.target)!.push(e.source);
  }

  for (const id of order) {
    const ps = parentsOf.get(id) ?? [];
    const depth = ps.length === 0 ? 0 : Math.max(...ps.map((p) => (layerOf.get(p) ?? 0) + 1));
    layerOf.set(id, depth);
  }

  const maxLayer = Math.max(0, ...Array.from(layerOf.values()));
  const byLayer = new Map<number, string[]>();
  for (const id of order) {
    const l = layerOf.get(id) ?? 0;
    if (!byLayer.has(l)) byLayer.set(l, []);
    byLayer.get(l)!.push(id);
  }

  const colSpacing = 285;
  const rowSpacing = 152;

  return nodes.map((node) => {
    const layer = layerOf.get(node.id) ?? 0;
    const colList = byLayer.get(layer) ?? [node.id];
    const rowIdx = colList.indexOf(node.id);
    const visualCol = rtl ? maxLayer - layer : layer;
    const yOffset = ((colList.length - 1) * rowSpacing) / 2;
    return {
      ...node,
      position: {
        x: 40 + visualCol * colSpacing,
        y: Math.round(140 + rowIdx * rowSpacing - yOffset),
      },
    };
  });
}

async function executeNode(
  node: PipelineNodeRecord,
  inputs: FileArtifact[]
): Promise<{ artifacts: FileArtifact[]; warnings: string[]; summary: string }> {
  switch (node.typeId) {
    case 'input-files':
      return filterInputExtensions(inputs, String(node.config.filterExt || ''));
    case 'image-resize':
      return processImageResize(inputs, node.config);
    case 'image-convert':
      return processImageConvert(inputs, node.config);
    case 'image-crop-pad':
      return processImageCropPad(inputs, node.config);
    case 'image-collage':
      return processImageCollage(inputs, node.config);
    case 'image-watermark':
      return processImageWatermark(inputs, node.config);
    case 'image-filter':
      return processImageFilter(inputs, node.config);
    case 'pdf-merge':
      return processPdfMerge(inputs, node.config);
    case 'pdf-extract':
      return processPdfExtract(inputs, node.config);
    case 'pdf-split-pages':
      return processPdfSplitPages(inputs, node.config);
    case 'pdf-strip-meta':
      return processPdfStripMeta(inputs, node.config);
    case 'pdf-watermark':
      return processPdfWatermark(inputs, node.config);
    case 'images-to-pdf':
      return processImagesToPdf(inputs, node.config);
    case 'csv-to-json':
      return processCsvToJson(inputs, node.config);
    case 'json-to-csv':
      return processJsonToCsv(inputs, node.config);
    case 'json-format-query':
      return processJsonFormatQuery(inputs, node.config);
    case 'data-dedupe-filter':
      return processDataDedupeFilter(inputs, node.config);
    case 'diff-compare':
      return processDiffCompare(inputs);
    case 'pii-redact':
      return processPiiRedact(inputs, node.config);
    case 'file-forensics':
      return processFileForensics(inputs, node.config);
    case 'text-encode':
      return processTextEncode(inputs, node.config);
    case 'text-regex':
      return processTextRegex(inputs, node.config);
    case 'crypto-hash':
      return processCryptoHash(inputs, node.config);
    case 'crypto-aes':
      return processCryptoAes(inputs, node.config);
    case 'self-decrypt-html':
      return processSelfDecryptHtml(inputs, node.config);
    case 'qr-generate':
      return processQrGenerate(inputs, node.config);
    case 'markdown-to-html':
      return processMarkdownToHtml(inputs, node.config);
    case 'audio-transform':
      return processAudioTransform(inputs, node.config);
    case 'batch-rename':
      return processBatchRename(inputs, node.config);
    case 'output-export':
      return processOutputExport(inputs, node.config);
    default:
      return { artifacts: inputs, warnings: [], summary: 'Passed through' };
  }
}

export async function runPipeline(
  nodes: PipelineNodeRecord[],
  edges: PipelineEdgeRecord[],
  sourceFiles: FileArtifact[],
  onNodeUpdate?: (report: NodeExecutionReport) => void
): Promise<PipelineRunResult> {
  const startAll = performance.now();
  const order = topologicalSort(nodes, edges);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const incomingEdges = new Map<string, string[]>();
  const outgoingEdges = new Map<string, string[]>();

  for (const n of nodes) {
    incomingEdges.set(n.id, []);
    outgoingEdges.set(n.id, []);
  }
  for (const e of edges) {
    if (incomingEdges.has(e.target) && outgoingEdges.has(e.source)) {
      incomingEdges.get(e.target)!.push(e.source);
      outgoingEdges.get(e.source)!.push(e.target);
    }
  }

  const reports: Record<string, NodeExecutionReport> = {};

  for (const nodeId of order) {
    const node = nodeMap.get(nodeId)!;
    const parents = incomingEdges.get(nodeId) ?? [];

    let nodeInputs: FileArtifact[] = [];
    if (node.typeId === 'input-files') {
      nodeInputs = sourceFiles;
    } else if (parents.length > 0) {
      for (const pid of parents) {
        const parentReport = reports[pid];
        if (parentReport && parentReport.status !== 'error') {
          nodeInputs = nodeInputs.concat(parentReport.artifacts);
        }
      }
    }

    const inputBytes = sumBytes(nodeInputs);

    if (node.disabled) {
      const skippedReport: NodeExecutionReport = {
        nodeId,
        status: 'skipped',
        inputCount: nodeInputs.length,
        outputCount: nodeInputs.length,
        inputBytes,
        outputBytes: inputBytes,
        durationMs: 0,
        summary: 'Bypassed',
        warnings: [],
        artifacts: nodeInputs,
      };
      reports[nodeId] = skippedReport;
      onNodeUpdate?.(skippedReport);
      continue;
    }

    const runningReport: NodeExecutionReport = {
      nodeId,
      status: 'running',
      inputCount: nodeInputs.length,
      outputCount: 0,
      inputBytes,
      outputBytes: 0,
      durationMs: 0,
      warnings: [],
      artifacts: [],
    };
    reports[nodeId] = runningReport;
    onNodeUpdate?.(runningReport);

    const t0 = performance.now();
    try {
      const res = await executeNode(node, nodeInputs);
      const durationMs = Math.max(1, Math.round(performance.now() - t0));
      const zipPrimary =
        node.typeId === 'output-export'
          ? res.artifacts.find((a) => a.mimeType === 'application/zip')
          : undefined;
      const doneReport: NodeExecutionReport = {
        nodeId,
        status: 'done',
        inputCount: nodeInputs.length,
        outputCount: zipPrimary ? 1 : res.artifacts.length,
        inputBytes,
        outputBytes: zipPrimary ? zipPrimary.bytes.length : sumBytes(res.artifacts),
        durationMs,
        summary: res.summary,
        warnings: res.warnings,
        artifacts: res.artifacts,
      };
      reports[nodeId] = doneReport;
      onNodeUpdate?.(doneReport);
    } catch (err) {
      const durationMs = Math.max(1, Math.round(performance.now() - t0));
      const errorReport: NodeExecutionReport = {
        nodeId,
        status: 'error',
        inputCount: nodeInputs.length,
        outputCount: 0,
        inputBytes,
        outputBytes: 0,
        durationMs,
        warnings: [],
        error: err instanceof Error ? err.message : String(err),
        artifacts: [],
      };
      reports[nodeId] = errorReport;
      onNodeUpdate?.(errorReport);
    }
  }

  const sinkNodes = order.filter((id) => {
    const n = nodeMap.get(id)!;
    return n.typeId === 'output-export' || (outgoingEdges.get(id)?.length ?? 0) === 0;
  });

  const finalArtifacts: FileArtifact[] = [];
  for (const sid of sinkNodes) {
    const rep = reports[sid];
    if (rep && rep.artifacts.length > 0) {
      finalArtifacts.push(...rep.artifacts);
    }
  }

  const totalInputBytes = sumBytes(sourceFiles);
  const primaryFinal =
    finalArtifacts.find((a) => a.mimeType === 'application/zip') ?? null;
  const totalOutputBytes = primaryFinal
    ? primaryFinal.bytes.length
    : sumBytes(finalArtifacts);

  return {
    reports,
    finalArtifacts,
    totalInputBytes,
    totalOutputBytes,
    totalDurationMs: Math.max(1, Math.round(performance.now() - startAll)),
    order,
  };
}
