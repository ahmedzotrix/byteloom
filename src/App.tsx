import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useUpdateNodeInternals,
  type Connection,
  type Edge,
} from '@xyflow/react';
import { NODE_MAP } from './engine/registry';
import {
  BUILTIN_RECIPES,
  decodeRecipeFromHash,
  encodeRecipeToHash,
  parsePortableRecipeJson,
  serializeRecipeToJson,
} from './engine/recipes';
import { runPipeline } from './engine/runner';
import { generateSamplePack } from './engine/samples';
import type {
  FileArtifact,
  Locale,
  NodeExecutionReport,
  NodeTypeId,
  PipelineEdgeRecord,
  PipelineNodeRecord,
  PipelineRunResult,
  ThemeMode,
} from './engine/types';
import { UI_COPY } from './i18n/translations';
import { BatchDock } from './components/BatchDock';
import { InspectorPanel } from './components/InspectorPanel';
import { NodePalette } from './components/NodePalette';
import { PipelineNode, type ByteLoomFlowNode } from './components/PipelineNode';
import { TopBar } from './components/TopBar';

const nodeTypes = { byteloom: PipelineNode };

function mirrorPositionsForLocale(
  nodes: PipelineNodeRecord[],
  targetLocale: Locale
): PipelineNodeRecord[] {
  if (targetLocale === 'en' || nodes.length <= 1) return nodes;
  const xs = nodes.map((n) => n.position.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  return nodes.map((n) => ({
    ...n,
    position: {
      x: maxX - n.position.x + minX,
      y: n.position.y,
    },
  }));
}

function toFlowNodes(
  records: PipelineNodeRecord[],
  locale: Locale,
  reports: Record<string, NodeExecutionReport>
): ByteLoomFlowNode[] {
  return records.map((rec) => ({
    id: rec.id,
    type: 'byteloom',
    position: rec.position,
    data: {
      typeId: rec.typeId,
      config: rec.config,
      disabled: rec.disabled,
      locale,
      report: reports[rec.id],
    },
  }));
}

function toFlowEdges(records: PipelineEdgeRecord[], animated: boolean): Edge[] {
  return records.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    animated,
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 16,
      height: 16,
    },
  }));
}

function downloadArtifact(artifact: FileArtifact) {
  const blob = new Blob([new Uint8Array(artifact.bytes)], { type: artifact.mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = artifact.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function WorkbenchInner() {
  const { fitView, screenToFlowPosition, getNodes } = useReactFlow();
  const updateNodeInternals = useUpdateNodeInternals();
  const [locale, setLocale] = useState<Locale>('en');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [activeRecipeId, setActiveRecipeId] = useState<string>(BUILTIN_RECIPES[0].id);

  const [nodes, setNodes, onNodesChange] = useNodesState<ByteLoomFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'config' | 'output'>('config');
  const [sourceFiles, setSourceFiles] = useState<FileArtifact[]>([]);
  const [reports, setReports] = useState<Record<string, NodeExecutionReport>>({});
  const [runResult, setRunResult] = useState<PipelineRunResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  const toastTimer = useRef<number | null>(null);
  const t = UI_COPY[locale];

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Sync HTML dir, lang, and theme attributes
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const loadGraph = useCallback(
    (rawNodes: PipelineNodeRecord[], rawEdges: PipelineEdgeRecord[], targetLocale: Locale) => {
      const positioned = mirrorPositionsForLocale(rawNodes, targetLocale);
      setNodes(toFlowNodes(positioned, targetLocale, {}));
      setEdges(toFlowEdges(rawEdges, false));
      setReports({});
      setRunResult(null);
      setSelectedNodeId(positioned[1]?.id ?? positioned[0]?.id ?? null);
      setInspectorTab('config');
      window.setTimeout(() => fitView({ padding: 0.2, duration: 240 }), 40);
    },
    [fitView, setEdges, setNodes]
  );

  // Initial load: check shareable #recipe= hash, else load starter recipe + real synthetic demo pack
  useEffect(() => {
    const shared = decodeRecipeFromHash(window.location.hash);
    if (shared) {
      setActiveRecipeId('custom');
      loadGraph(shared.nodes, shared.edges, 'en');
      void generateSamplePack('images').then(setSourceFiles);
      return;
    }
    const starter = BUILTIN_RECIPES[0];
    setActiveRecipeId(starter.id);
    loadGraph(starter.nodes, starter.edges, 'en');
    void generateSamplePack(starter.samplePack).then(setSourceFiles);
  }, [loadGraph]);

  // Keep node data synchronized and refresh React Flow handle anchors when locale flips LTR <-> RTL
  useEffect(() => {
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        data: {
          ...n.data,
          locale,
          report: reports[n.id],
        },
      }))
    );
  }, [locale, reports, setNodes]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const ids = getNodes().map((n) => n.id);
      if (ids.length === 0) return;
      updateNodeInternals(ids);
      window.requestAnimationFrame(() => {
        fitView({ padding: 0.18, duration: 200 });
      });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [locale, getNodes, updateNodeInternals, fitView]);

  const toPipelineRecords = useCallback((): {
    pNodes: PipelineNodeRecord[];
    pEdges: PipelineEdgeRecord[];
  } => {
    const pNodes: PipelineNodeRecord[] = nodes.map((n) => ({
      id: n.id,
      typeId: n.data.typeId,
      position: n.position,
      config: n.data.config,
      disabled: n.data.disabled,
    }));
    const pEdges: PipelineEdgeRecord[] = edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
    }));
    return { pNodes, pEdges };
  }, [edges, nodes]);

  const handleSelectRecipe = useCallback(
    async (recipeId: string) => {
      const found = BUILTIN_RECIPES.find((r) => r.id === recipeId);
      if (!found) return;
      setActiveRecipeId(found.id);
      loadGraph(found.nodes, found.edges, locale);
      const samples = await generateSamplePack(found.samplePack);
      setSourceFiles(samples);
    },
    [loadGraph, locale]
  );

  const handleToggleLocale = useCallback(() => {
    const nextLocale: Locale = locale === 'en' ? 'ar' : 'en';
    // Mirror current canvas X coordinates around their bounding center so flow direction flips naturally
    setNodes((prev) => {
      if (prev.length <= 1) return prev;
      const xs = prev.map((n) => n.position.x);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      return prev.map((n) => ({
        ...n,
        position: { x: maxX - n.position.x + minX, y: n.position.y },
        data: { ...n.data, locale: nextLocale },
      }));
    });
    setLocale(nextLocale);
    window.setTimeout(() => fitView({ padding: 0.2, duration: 220 }), 50);
  }, [fitView, locale, setNodes]);

  const handleRunPipeline = useCallback(async () => {
    if (isRunning) return;
    setIsRunning(true);
    setReports({});
    setRunResult(null);
    setEdges((prev) => prev.map((e) => ({ ...e, animated: true })));

    try {
      let activeFiles = sourceFiles;
      if (activeFiles.length === 0) {
        const activeRecipe = BUILTIN_RECIPES.find((r) => r.id === activeRecipeId);
        activeFiles = await generateSamplePack(activeRecipe?.samplePack ?? 'images');
        setSourceFiles(activeFiles);
      }

      const { pNodes, pEdges } = toPipelineRecords();
      const result = await runPipeline(pNodes, pEdges, activeFiles, (rep) => {
        setReports((prev) => ({ ...prev, [rep.nodeId]: rep }));
      });
      setRunResult(result);

      // Select output node and switch inspector to Output tab so user sees instant before/after proof
      const outputNode =
        pNodes.find((n) => n.typeId === 'output-export') ??
        pNodes[pNodes.length - 1] ??
        null;
      if (outputNode) {
        setSelectedNodeId(outputNode.id);
        setInspectorTab('output');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    } finally {
      setIsRunning(false);
      setEdges((prev) => prev.map((e) => ({ ...e, animated: false })));
    }
  }, [activeRecipeId, isRunning, setEdges, showToast, sourceFiles, toPipelineRecords]);

  // Keyboard shortcut Ctrl+Enter / Cmd+Enter to execute pipeline
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleRunPipeline();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRunPipeline]);

  const handleAddNode = useCallback(
    (typeId: NodeTypeId, dropPosition?: { x: number; y: number }) => {
      const def = NODE_MAP[typeId];
      if (!def) return;
      const newId = `node-${Date.now().toString(36)}`;
      const dirSign = locale === 'ar' ? -1 : 1;

      const anchor =
        nodes.find((n) => n.id === selectedNodeId) ?? nodes[nodes.length - 1] ?? null;

      const pos = dropPosition ?? {
        x: anchor ? anchor.position.x + 275 * dirSign : 80,
        y: anchor ? anchor.position.y + 30 : 120,
      };

      const nextNode: ByteLoomFlowNode = {
        id: newId,
        type: 'byteloom',
        position: pos,
        data: {
          typeId,
          config: { ...def.defaultConfig },
          locale,
        },
      };

      setNodes((prev) => [...prev, nextNode]);
      if (anchor && def.hasInput && NODE_MAP[anchor.data.typeId]?.hasOutput && !dropPosition) {
        setEdges((prev) =>
          addEdge(
            {
              id: `e-${anchor.id}-${newId}`,
              source: anchor.id,
              target: newId,
              markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
            },
            prev
          )
        );
      }
      setSelectedNodeId(newId);
      setInspectorTab('config');
      setActiveRecipeId('custom');
    },
    [locale, nodes, selectedNodeId, setEdges, setNodes]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
          },
          eds
        )
      );
      setActiveRecipeId('custom');
    },
    [setEdges]
  );

  const handleUpdateConfig = useCallback(
    (nodeId: string, key: string, value: string | number | boolean) => {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...n.data, config: { ...n.data.config, [key]: value } } }
            : n
        )
      );
    },
    [setNodes]
  );

  const handleToggleDisabled = useCallback(
    (nodeId: string) => {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, disabled: !n.data.disabled } } : n
        )
      );
    },
    [setNodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      setNodes((prev) => prev.filter((n) => n.id !== nodeId));
      setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
      setActiveRecipeId('custom');
    },
    [selectedNodeId, setEdges, setNodes]
  );

  const handleAddFiles = useCallback(async (fileList: FileList) => {
    const incoming: FileArtifact[] = [];
    for (const f of Array.from(fileList)) {
      const buf = await f.arrayBuffer();
      incoming.push({
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: f.name,
        mimeType: f.type || 'application/octet-stream',
        bytes: new Uint8Array(buf),
        originalSize: f.size,
      });
    }
    setSourceFiles((prev) => {
      const nonSynthetic = prev.filter((x) => !x.meta?.synthetic);
      return [...nonSynthetic, ...incoming];
    });
  }, []);

  const handleLoadSample = useCallback(async () => {
    const recipe = BUILTIN_RECIPES.find((r) => r.id === activeRecipeId);
    const pack = await generateSamplePack(recipe?.samplePack ?? 'images');
    setSourceFiles(pack);
    showToast(t.sampleLoadedToast);
  }, [activeRecipeId, showToast, t.sampleLoadedToast]);

  const handleShareLink = useCallback(async () => {
    const { pNodes, pEdges } = toPipelineRecords();
    const canonicalNodes = locale === 'ar' ? mirrorPositionsForLocale(pNodes, 'ar') : pNodes;
    const hash = encodeRecipeToHash(canonicalNodes, pEdges, 'Shared ByteLoom Recipe');
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard may be restricted in headless contexts
    }
    setCopiedLink(true);
    showToast(t.shareNoteNoPassphrase);
    window.setTimeout(() => setCopiedLink(false), 2000);
  }, [locale, showToast, t.shareNoteNoPassphrase, toPipelineRecords]);

  const handleExportJson = useCallback(() => {
    const { pNodes, pEdges } = toPipelineRecords();
    const canonicalNodes = locale === 'ar' ? mirrorPositionsForLocale(pNodes, 'ar') : pNodes;
    const json = serializeRecipeToJson(canonicalNodes, pEdges, 'ByteLoom Recipe');
    const bytes = new TextEncoder().encode(json);
    downloadArtifact({
      id: 'recipe-export',
      name: 'recipe.byteloom.json',
      mimeType: 'application/json',
      bytes,
      originalSize: bytes.length,
    });
  }, [locale, toPipelineRecords]);

  const handleImportJson = useCallback(
    (text: string) => {
      try {
        const parsed = parsePortableRecipeJson(text);
        setActiveRecipeId('custom');
        loadGraph(parsed.nodes, parsed.edges, locale);
        showToast(t.recipeImportedToast);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Invalid recipe JSON');
      }
    },
    [loadGraph, locale, showToast, t.recipeImportedToast]
  );

  const selectedNodeRecord: PipelineNodeRecord | null = useMemo(() => {
    const found = nodes.find((n) => n.id === selectedNodeId);
    if (!found) return null;
    return {
      id: found.id,
      typeId: found.data.typeId,
      position: found.position,
      config: found.data.config,
      disabled: found.data.disabled,
    };
  }, [nodes, selectedNodeId]);

  const handleDownloadPrimary = useCallback(() => {
    if (!runResult || runResult.finalArtifacts.length === 0) return;
    const zip = runResult.finalArtifacts.find((a) => a.mimeType === 'application/zip');
    downloadArtifact(zip ?? runResult.finalArtifacts[0]);
  }, [runResult]);

  return (
    <div className="bl-shell">
      <TopBar
        locale={locale}
        theme={theme}
        activeRecipeId={activeRecipeId}
        isRunning={isRunning}
        copiedLink={copiedLink}
        onSelectRecipe={(id) => void handleSelectRecipe(id)}
        onRunPipeline={() => void handleRunPipeline()}
        onShareLink={() => void handleShareLink()}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onToggleLocale={handleToggleLocale}
        onToggleMobilePalette={() => {
          setMobilePaletteOpen((v) => !v);
          setMobileInspectorOpen(false);
        }}
        onToggleMobileInspector={() => {
          setMobileInspectorOpen((v) => !v);
          setMobilePaletteOpen(false);
        }}
      />

      <main className="bl-workspace">
        <NodePalette
          locale={locale}
          isOpenMobile={mobilePaletteOpen}
          onCloseMobile={() => setMobilePaletteOpen(false)}
          onAddNode={(typeId) => handleAddNode(typeId)}
        />

        <div className="bl-center">
          <div
            className="bl-canvas-wrap"
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('application/byteloom-node')) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
              }
            }}
            onDrop={(e) => {
              const typeId = e.dataTransfer.getData('application/byteloom-node') as NodeTypeId;
              if (typeId && NODE_MAP[typeId]) {
                e.preventDefault();
                const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
                handleAddNode(typeId, pos);
              }
            }}
          >
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_evt, node) => {
                setSelectedNodeId(node.id);
                if (reports[node.id]?.status === 'done') {
                  setInspectorTab('output');
                }
              }}
              onPaneClick={() => setSelectedNodeId(null)}
              fitView
              minZoom={0.25}
              fitViewOptions={{ padding: 0.2 }}
              proOptions={{ hideAttribution: true }}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={22}
                size={1.25}
                color={theme === 'light' ? '#CFCBC1' : '#2D3138'}
              />
              <Controls position={locale === 'ar' ? 'bottom-right' : 'bottom-left'} />
              <MiniMap
                position={locale === 'ar' ? 'bottom-left' : 'bottom-right'}
                pannable
                zoomable
                nodeColor={theme === 'light' ? '#B5B1A5' : '#464B56'}
                maskColor={theme === 'light' ? 'rgba(243,242,238,0.65)' : 'rgba(18,19,21,0.72)'}
              />
            </ReactFlow>

            {toast && (
              <div
                role="status"
                aria-live="polite"
                className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-md bg-[var(--header-bg)] text-[var(--header-ink)] border border-[var(--header-border)] text-[12px] font-medium shadow-md"
              >
                {toast}
              </div>
            )}
          </div>

          <BatchDock
            locale={locale}
            files={sourceFiles}
            runResult={runResult}
            onAddFiles={(fl) => void handleAddFiles(fl)}
            onRemoveFile={(id) => setSourceFiles((prev) => prev.filter((f) => f.id !== id))}
            onClearFiles={() => setSourceFiles([])}
            onLoadSample={() => void handleLoadSample()}
            onDownloadPrimary={handleDownloadPrimary}
          />
        </div>

        <InspectorPanel
          locale={locale}
          isOpenMobile={mobileInspectorOpen}
          selectedNode={selectedNodeRecord}
          report={selectedNodeId ? reports[selectedNodeId] ?? null : null}
          sourceFiles={sourceFiles}
          activeTab={inspectorTab}
          onTabChange={setInspectorTab}
          onCloseMobile={() => setMobileInspectorOpen(false)}
          onUpdateConfig={handleUpdateConfig}
          onToggleDisabled={handleToggleDisabled}
          onDeleteNode={handleDeleteNode}
          onDownloadArtifact={downloadArtifact}
        />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <WorkbenchInner />
    </ReactFlowProvider>
  );
}
