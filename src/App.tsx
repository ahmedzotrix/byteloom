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
  deleteSavedLocalRecipe,
  encodeRecipeToHash,
  loadSavedLocalRecipes,
  parsePortableRecipeJson,
  saveLocalRecipe,
  serializeRecipeToJson,
  type SavedLocalRecipe,
} from './engine/recipes';
import { computeAutoLayout, runPipeline, type PipelineCacheMap } from './engine/runner';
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
import { CommandPalette } from './components/CommandPalette';
import { InspectorPanel } from './components/InspectorPanel';
import { NodePalette } from './components/NodePalette';
import { PipelineNode, type ByteLoomFlowNode } from './components/PipelineNode';
import { RecipeGalleryModal } from './components/RecipeGalleryModal';
import { TopBar } from './components/TopBar';

const nodeTypes = { byteloom: PipelineNode };

interface GraphSnapshot {
  nodes: PipelineNodeRecord[];
  edges: PipelineEdgeRecord[];
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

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
    sourceHandle: e.sourceHandle,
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
  const embedMode = useMemo(() => new URLSearchParams(window.location.search).get('embed') === '1', []);

  const [locale, setLocale] = useState<Locale>('en');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [activeRecipeId, setActiveRecipeId] = useState<string>(BUILTIN_RECIPES[0].id);
  const [savedRecipes, setSavedRecipes] = useState<SavedLocalRecipe[]>(() => loadSavedLocalRecipes());

  const [nodes, setNodes, onNodesChange] = useNodesState<ByteLoomFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const [past, setPast] = useState<GraphSnapshot[]>([]);
  const [future, setFuture] = useState<GraphSnapshot[]>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'config' | 'output' | 'waterfall'>('config');
  const [sourceFiles, setSourceFiles] = useState<FileArtifact[]>([]);
  const [reports, setReports] = useState<Record<string, NodeExecutionReport>>({});
  const [runResult, setRunResult] = useState<PipelineRunResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [liveMode, setLiveMode] = useState(false);

  const [cmdOpen, setCmdOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [deferredInstall, setDeferredInstall] = useState<BeforeInstallPromptEvent | null>(null);

  const toastTimer = useRef<number | null>(null);
  const liveDebounce = useRef<number | null>(null);
  const abortCtrlRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<PipelineCacheMap>(new Map());
  const pendingAutoRun = useRef(false);
  const t = UI_COPY[locale];

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Capture PWA beforeinstallprompt cleanly
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredInstall(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const toPipelineRecords = useCallback((): GraphSnapshot => {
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
      sourceHandle: e.sourceHandle ?? undefined,
      target: e.target,
    }));
    return { nodes: pNodes, edges: pEdges };
  }, [edges, nodes]);

  const pushHistory = useCallback(() => {
    const snap = toPipelineRecords();
    if (snap.nodes.length === 0) return;
    setPast((prev) => [...prev.slice(-24), snap]);
    setFuture([]);
  }, [toPipelineRecords]);

  const loadGraph = useCallback(
    (rawNodes: PipelineNodeRecord[], rawEdges: PipelineEdgeRecord[], targetLocale: Locale) => {
      const positioned = mirrorPositionsForLocale(rawNodes, targetLocale);
      cacheRef.current.clear();
      setNodes(toFlowNodes(positioned, targetLocale, {}));
      setEdges(toFlowEdges(rawEdges, false));
      setReports({});
      setRunResult(null);
      setPast([]);
      setFuture([]);
      setSelectedNodeId(positioned[1]?.id ?? positioned[0]?.id ?? null);
      setInspectorTab('config');
      window.setTimeout(() => fitView({ padding: 0.16, duration: 240 }), 50);
    },
    [fitView, setEdges, setNodes]
  );

  // Initial load & live hashchange support for #preset= or #recipe= deep links
  useEffect(() => {
    const applyFromHash = (fallbackToStarter: boolean) => {
      const hash = window.location.hash;
      const presetMatch = hash.match(/preset=([a-z0-9-]+)/i);
      if (presetMatch) {
        const preset = BUILTIN_RECIPES.find((r) => r.id === presetMatch[1]);
        if (preset) {
          setActiveRecipeId(preset.id);
          loadGraph(preset.nodes, preset.edges, locale);
          void generateSamplePack(preset.samplePack).then(setSourceFiles);
          return;
        }
      }
      const shared = decodeRecipeFromHash(hash);
      if (shared) {
        setActiveRecipeId('custom');
        loadGraph(shared.nodes, shared.edges, locale);
        void generateSamplePack('images').then(setSourceFiles);
        return;
      }
      if (fallbackToStarter) {
        const starter = BUILTIN_RECIPES[0];
        setActiveRecipeId(starter.id);
        loadGraph(starter.nodes, starter.edges, 'en');
        void generateSamplePack(starter.samplePack).then(setSourceFiles);
      }
    };

    applyFromHash(true);
    const onHash = () => applyFromHash(false);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadGraph]);

  useEffect(() => {
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        data: { ...n.data, locale, report: reports[n.id] },
      }))
    );
  }, [locale, reports, setNodes]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const ids = getNodes().map((n) => n.id);
      if (ids.length === 0) return;
      updateNodeInternals(ids);
      window.requestAnimationFrame(() => {
        fitView({ padding: 0.16, duration: 200 });
      });
    }, 65);
    return () => window.clearTimeout(timer);
  }, [locale, getNodes, updateNodeInternals, fitView]);

  const handleRunPipeline = useCallback(
    async (explicitFiles?: FileArtifact[], forceFull = false) => {
      if (isRunning) return;
      setIsRunning(true);
      setEdges((prev) => prev.map((e) => ({ ...e, animated: true })));
      const ctrl = new AbortController();
      abortCtrlRef.current = ctrl;

      try {
        let activeFiles = explicitFiles ?? sourceFiles;
        if (activeFiles.length === 0) {
          const activeRecipe = BUILTIN_RECIPES.find((r) => r.id === activeRecipeId);
          activeFiles = await generateSamplePack(activeRecipe?.samplePack ?? 'images');
          setSourceFiles(activeFiles);
        }

        const snap = toPipelineRecords();
        const result = await runPipeline(snap.nodes, snap.edges, activeFiles, {
          signal: ctrl.signal,
          cache: cacheRef.current,
          forceFullRun: forceFull,
          onNodeUpdate: (rep) => {
            setReports((prev) => ({ ...prev, [rep.nodeId]: rep }));
          },
        });
        setRunResult(result);

        const outputNode =
          snap.nodes.find((n) => n.typeId === 'output-export') ??
          snap.nodes.filter((n) => !NODE_MAP[n.typeId]?.isAnnotation).slice(-1)[0] ??
          null;
        if (outputNode && !liveMode) {
          setSelectedNodeId(outputNode.id);
          setInspectorTab('output');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : String(err));
      } finally {
        abortCtrlRef.current = null;
        setIsRunning(false);
        setEdges((prev) => prev.map((e) => ({ ...e, animated: false })));
      }
    },
    [activeRecipeId, isRunning, liveMode, setEdges, showToast, sourceFiles, toPipelineRecords]
  );

  const handleCancelPipeline = useCallback(() => {
    abortCtrlRef.current?.abort();
  }, []);

  // Auto-run after Gallery "Load & Run" finishes updating graph + sample files
  useEffect(() => {
    if (pendingAutoRun.current && nodes.length > 0 && sourceFiles.length > 0 && !isRunning) {
      pendingAutoRun.current = false;
      void handleRunPipeline(sourceFiles, true);
    }
  }, [handleRunPipeline, isRunning, nodes.length, sourceFiles]);

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    const current = toPipelineRecords();
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [current, ...f.slice(0, 24)]);
    setNodes(toFlowNodes(previous.nodes, locale, reports));
    setEdges(toFlowEdges(previous.edges, false));
  }, [locale, past, reports, setEdges, setNodes, toPipelineRecords]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    const current = toPipelineRecords();
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, current]);
    setNodes(toFlowNodes(next.nodes, locale, reports));
    setEdges(toFlowEdges(next.edges, false));
  }, [future, locale, reports, setEdges, setNodes, toPipelineRecords]);

  const handleAutoLayout = useCallback(() => {
    pushHistory();
    const snap = toPipelineRecords();
    const arranged = computeAutoLayout(snap.nodes, snap.edges, locale === 'ar');
    setNodes(toFlowNodes(arranged, locale, reports));
    window.setTimeout(() => fitView({ padding: 0.16, duration: 220 }), 50);
  }, [fitView, locale, pushHistory, reports, setNodes, toPipelineRecords]);

  const handleSelectRecipe = useCallback(
    async (recipeId: string, autoRunAfter = false) => {
      if (recipeId.startsWith('saved:')) {
        const sid = recipeId.slice(6);
        const saved = savedRecipes.find((r) => r.id === sid);
        if (saved) {
          setActiveRecipeId(recipeId);
          loadGraph(saved.nodes, saved.edges, locale);
        }
        return;
      }
      const found = BUILTIN_RECIPES.find((r) => r.id === recipeId);
      if (!found) return;
      setActiveRecipeId(found.id);
      if (autoRunAfter) pendingAutoRun.current = true;
      loadGraph(found.nodes, found.edges, locale);
      const samples = await generateSamplePack(found.samplePack);
      setSourceFiles(samples);
    },
    [loadGraph, locale, savedRecipes]
  );

  const handleSaveLocal = useCallback(() => {
    const snap = toPipelineRecords();
    const canonical = locale === 'ar' ? mirrorPositionsForLocale(snap.nodes, 'ar') : snap.nodes;
    const currentName =
      BUILTIN_RECIPES.find((r) => r.id === activeRecipeId)?.name[locale] ||
      `Pipeline ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const updated = saveLocalRecipe(`${currentName} (Local)`, canonical, snap.edges);
    setSavedRecipes(updated);
    showToast(t.savedToast);
  }, [activeRecipeId, locale, showToast, t.savedToast, toPipelineRecords]);

  const handleToggleLocale = useCallback(() => {
    const nextLocale: Locale = locale === 'en' ? 'ar' : 'en';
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
  }, [locale, setNodes]);

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      const target = nodes.find((n) => n.id === nodeId);
      if (!target || target.data.typeId === 'input-files') return;
      pushHistory();
      const newId = `node-${Date.now().toString(36)}`;
      const cloned: ByteLoomFlowNode = {
        ...target,
        id: newId,
        selected: false,
        position: { x: target.position.x + 36, y: target.position.y + 44 },
        data: {
          ...target.data,
          config: { ...target.data.config },
          report: undefined,
        },
      };
      setNodes((prev) => [...prev, cloned]);
      setSelectedNodeId(newId);
      setActiveRecipeId('custom');
    },
    [nodes, pushHistory, setNodes]
  );

  // Global keyboard shortcuts: Ctrl+Enter, Ctrl+K, Ctrl+Z/Y, Ctrl+D (Duplicate)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === 'Enter') {
        e.preventDefault();
        void handleRunPipeline();
      } else if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'd' && selectedNodeId && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        handleDuplicateNode(selectedNodeId);
      } else if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleUndo();
      } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDuplicateNode, handleRedo, handleRunPipeline, handleUndo, selectedNodeId]);

  const handleAddNode = useCallback(
    (typeId: NodeTypeId, dropPosition?: { x: number; y: number }) => {
      const def = NODE_MAP[typeId];
      if (!def) return;
      pushHistory();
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
      if (
        anchor &&
        def.hasInput &&
        NODE_MAP[anchor.data.typeId]?.hasOutput &&
        !NODE_MAP[anchor.data.typeId]?.outputPorts &&
        !dropPosition
      ) {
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
    [locale, nodes, pushHistory, selectedNodeId, setEdges, setNodes]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      pushHistory();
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
    [pushHistory, setEdges]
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
      if (liveMode) {
        if (liveDebounce.current) window.clearTimeout(liveDebounce.current);
        liveDebounce.current = window.setTimeout(() => {
          void handleRunPipeline();
        }, 280);
      }
    },
    [handleRunPipeline, liveMode, setNodes]
  );

  const handleToggleDisabled = useCallback(
    (nodeId: string) => {
      pushHistory();
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, disabled: !n.data.disabled } } : n
        )
      );
    },
    [pushHistory, setNodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      pushHistory();
      setNodes((prev) => prev.filter((n) => n.id !== nodeId));
      setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
      setActiveRecipeId('custom');
    },
    [pushHistory, selectedNodeId, setEdges, setNodes]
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
    cacheRef.current.clear();
    setSourceFiles((prev) => {
      const nonSynthetic = prev.filter((x) => !x.meta?.synthetic);
      return [...nonSynthetic, ...incoming];
    });
  }, []);

  const handleLoadSample = useCallback(async () => {
    const recipe = BUILTIN_RECIPES.find((r) => r.id === activeRecipeId);
    const pack = await generateSamplePack(recipe?.samplePack ?? 'images');
    cacheRef.current.clear();
    setSourceFiles(pack);
    showToast(t.sampleLoadedToast);
  }, [activeRecipeId, showToast, t.sampleLoadedToast]);

  const handleShareLink = useCallback(async () => {
    const snap = toPipelineRecords();
    const canonicalNodes = locale === 'ar' ? mirrorPositionsForLocale(snap.nodes, 'ar') : snap.nodes;
    const hash = encodeRecipeToHash(canonicalNodes, snap.edges, 'Shared ByteLoom Recipe');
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
    const snap = toPipelineRecords();
    const canonicalNodes = locale === 'ar' ? mirrorPositionsForLocale(snap.nodes, 'ar') : snap.nodes;
    const json = serializeRecipeToJson(canonicalNodes, snap.edges, 'ByteLoom Recipe');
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

  const allNodeRecords = useMemo<PipelineNodeRecord[]>(
    () =>
      nodes.map((n) => ({
        id: n.id,
        typeId: n.data.typeId,
        position: n.position,
        config: n.data.config,
        disabled: n.data.disabled,
      })),
    [nodes]
  );

  const selectedNodeRecord = useMemo(
    () => allNodeRecords.find((n) => n.id === selectedNodeId) ?? null,
    [allNodeRecords, selectedNodeId]
  );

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
        savedRecipes={savedRecipes}
        isRunning={isRunning}
        liveMode={liveMode}
        embedMode={embedMode}
        canInstallPwa={Boolean(deferredInstall)}
        copiedLink={copiedLink}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onSelectRecipe={(id) => void handleSelectRecipe(id)}
        onRunPipeline={() => void handleRunPipeline()}
        onCancelPipeline={handleCancelPipeline}
        onToggleLiveMode={() => setLiveMode((v) => !v)}
        onOpenGallery={() => setGalleryOpen(true)}
        onInstallPwa={async () => {
          if (!deferredInstall) return;
          await deferredInstall.prompt();
          setDeferredInstall(null);
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onAutoLayout={handleAutoLayout}
        onSaveLocal={handleSaveLocal}
        onOpenCommandPalette={() => setCmdOpen(true)}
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
        {!embedMode && (
          <NodePalette
            locale={locale}
            isOpenMobile={mobilePaletteOpen}
            onCloseMobile={() => setMobilePaletteOpen(false)}
            onAddNode={(typeId) => handleAddNode(typeId)}
          />
        )}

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
              minZoom={0.22}
              fitViewOptions={{ padding: 0.16 }}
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
            onRemoveFile={(id) => {
              cacheRef.current.clear();
              setSourceFiles((prev) => prev.filter((f) => f.id !== id));
            }}
            onClearFiles={() => {
              cacheRef.current.clear();
              setSourceFiles([]);
            }}
            onLoadSample={() => void handleLoadSample()}
            onDownloadPrimary={handleDownloadPrimary}
          />
        </div>

        <InspectorPanel
          locale={locale}
          isOpenMobile={mobileInspectorOpen}
          selectedNode={selectedNodeRecord}
          allNodes={allNodeRecords}
          report={selectedNodeId ? reports[selectedNodeId] ?? null : null}
          runResult={runResult}
          sourceFiles={sourceFiles}
          activeTab={inspectorTab}
          onTabChange={setInspectorTab}
          onSelectNode={(id) => setSelectedNodeId(id)}
          onCloseMobile={() => setMobileInspectorOpen(false)}
          onUpdateConfig={handleUpdateConfig}
          onToggleDisabled={handleToggleDisabled}
          onDuplicateNode={handleDuplicateNode}
          onDeleteNode={handleDeleteNode}
          onDownloadArtifact={downloadArtifact}
        />
      </main>

      <CommandPalette
        open={cmdOpen}
        locale={locale}
        savedRecipes={savedRecipes}
        onClose={() => setCmdOpen(false)}
        onAddNode={(typeId) => handleAddNode(typeId)}
        onSelectRecipe={(id) => void handleSelectRecipe(id)}
        onLoadSavedRecipe={(sr) => {
          setActiveRecipeId(`saved:${sr.id}`);
          loadGraph(sr.nodes, sr.edges, locale);
        }}
        onDeleteSavedRecipe={(id) => setSavedRecipes(deleteSavedLocalRecipe(id))}
        onRunPipeline={() => void handleRunPipeline()}
        onAutoLayout={handleAutoLayout}
      />

      <RecipeGalleryModal
        open={galleryOpen}
        locale={locale}
        onClose={() => setGalleryOpen(false)}
        onLoadAndRun={(id) => void handleSelectRecipe(id, true)}
      />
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
