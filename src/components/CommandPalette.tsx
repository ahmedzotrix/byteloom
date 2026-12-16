import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Command, LayoutGrid, Play, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { BUILTIN_RECIPES, type SavedLocalRecipe } from '../engine/recipes';
import { CATEGORY_META, NODE_DEFINITIONS } from '../engine/registry';
import type { Locale, NodeTypeId } from '../engine/types';
import { UI_COPY } from '../i18n/translations';
import { IconGlyph } from './IconGlyph';

interface CommandPaletteProps {
  open: boolean;
  locale: Locale;
  savedRecipes: SavedLocalRecipe[];
  onClose: () => void;
  onAddNode: (typeId: NodeTypeId) => void;
  onSelectRecipe: (recipeId: string) => void;
  onLoadSavedRecipe: (recipe: SavedLocalRecipe) => void;
  onDeleteSavedRecipe: (id: string) => void;
  onRunPipeline: () => void;
  onAutoLayout: () => void;
}

interface PaletteItem {
  id: string;
  group: 'action' | 'recipe' | 'saved' | 'node';
  title: string;
  subtitle: string;
  color?: string;
  iconName?: string;
  run: () => void;
  onDelete?: () => void;
}

export function CommandPalette({
  open,
  locale,
  savedRecipes,
  onClose,
  onAddNode,
  onSelectRecipe,
  onLoadSavedRecipe,
  onDeleteSavedRecipe,
  onRunPipeline,
  onAutoLayout,
}: CommandPaletteProps) {
  const t = UI_COPY[locale];
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [
      {
        id: 'act-run',
        group: 'action',
        title: t.runPipeline,
        subtitle: 'Ctrl+Enter',
        run: () => {
          onClose();
          onRunPipeline();
        },
      },
      {
        id: 'act-layout',
        group: 'action',
        title: t.autoLayout,
        subtitle: locale === 'ar' ? 'تنظيم المسار بصرياً' : 'Align nodes cleanly into columns',
        run: () => {
          onClose();
          onAutoLayout();
        },
      },
      ...savedRecipes.map((sr) => ({
        id: `saved-${sr.id}`,
        group: 'saved' as const,
        title: sr.title || 'Saved Recipe',
        subtitle: `${sr.nodes.length} nodes`,
        run: () => {
          onClose();
          onLoadSavedRecipe(sr);
        },
        onDelete: () => onDeleteSavedRecipe(sr.id),
      })),
      ...BUILTIN_RECIPES.map((r) => ({
        id: `rec-${r.id}`,
        group: 'recipe' as const,
        title: r.name[locale],
        subtitle: r.description[locale],
        run: () => {
          onClose();
          onSelectRecipe(r.id);
        },
      })),
      ...NODE_DEFINITIONS.map((def) => ({
        id: `node-${def.typeId}`,
        group: 'node' as const,
        title: def.label[locale],
        subtitle: def.shortDesc[locale],
        color: CATEGORY_META[def.category].colorVar,
        iconName: def.icon,
        run: () => {
          onClose();
          onAddNode(def.typeId);
        },
      })),
    ];

    if (!q) return list;
    return list.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
    );
  }, [
    locale,
    onAddNode,
    onAutoLayout,
    onClose,
    onDeleteSavedRecipe,
    onLoadSavedRecipe,
    onRunPipeline,
    onSelectRecipe,
    query,
    savedRecipes,
    t.autoLayout,
    t.runPipeline,
  ]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.commandPalette}
      className="fixed inset-0 z-50 bg-black/55 flex items-start justify-center pt-[10vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface-panel)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIdx((i) => Math.min(items.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIdx((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter' && items[activeIdx]) {
            e.preventDefault();
            items[activeIdx].run();
          }
        }}
      >
        <div className="px-3.5 py-2.5 border-b border-[var(--border-hairline)] flex items-center gap-2.5 bg-[var(--surface-elevated)]">
          <Search size={15} className="text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.cmdPlaceholder}
            aria-label={t.cmdPlaceholder}
            className="flex-1 bg-transparent border-0 outline-none text-[13.5px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
          <kbd
            dir="ltr"
            className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-muted)]"
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-1.5 space-y-0.5">
          {items.length === 0 ? (
            <div className="py-10 text-center text-[12.5px] text-[var(--ink-muted)]">
              {t.noCmdResults}
            </div>
          ) : (
            items.map((item, idx) => (
              <div
                key={item.id}
                className={`rounded-md flex items-center gap-2.5 px-2.5 py-2 cursor-pointer transition-colors ${
                  idx === activeIdx
                    ? 'bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                    : 'hover:bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
                }`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={item.run}
              >
                <span
                  className="w-6 h-6 rounded flex items-center justify-center shrink-0 bg-[var(--surface-elevated)] border border-[var(--border-hairline)]"
                  style={{ color: item.color || 'var(--accent-text)' }}
                >
                  {item.group === 'node' && item.iconName ? (
                    <IconGlyph name={item.iconName} size={13} />
                  ) : item.group === 'recipe' ? (
                    <Sparkles size={13} />
                  ) : item.group === 'saved' ? (
                    <Bookmark size={13} />
                  ) : item.id === 'act-run' ? (
                    <Play size={12} fill="currentColor" />
                  ) : (
                    <LayoutGrid size={13} />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold truncate">{item.title}</div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">{item.subtitle}</div>
                </div>

                {item.onDelete ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      item.onDelete?.();
                    }}
                    className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                    aria-label="Delete saved recipe"
                  >
                    <Trash2 size={13} />
                  </button>
                ) : item.group === 'node' ? (
                  <Plus size={13} className="text-[var(--ink-muted)] shrink-0" />
                ) : (
                  <Command size={12} className="text-[var(--ink-muted)] opacity-50 shrink-0" />
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
