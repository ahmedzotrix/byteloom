import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { CATEGORY_META, CATEGORY_ORDER, NODE_DEFINITIONS } from '../engine/registry';
import type { Locale, NodeTypeId } from '../engine/types';
import { UI_COPY } from '../i18n/translations';
import { IconGlyph } from './IconGlyph';

interface NodePaletteProps {
  locale: Locale;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onAddNode: (typeId: NodeTypeId) => void;
}

export function NodePalette({
  locale,
  isOpenMobile,
  onCloseMobile,
  onAddNode,
}: NodePaletteProps) {
  const t = UI_COPY[locale];
  const [query, setQuery] = useState('');

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATEGORY_ORDER.map((cat) => {
      const items = NODE_DEFINITIONS.filter((def) => {
        if (def.category !== cat) return false;
        if (!q) return true;
        return (
          def.label.en.toLowerCase().includes(q) ||
          def.label.ar.includes(q) ||
          def.shortDesc.en.toLowerCase().includes(q) ||
          def.typeId.toLowerCase().includes(q)
        );
      });
      return { category: cat, items };
    }).filter((g) => g.items.length > 0);
  }, [query]);

  return (
    <aside
      className={`bl-palette ${isOpenMobile ? 'is-open' : 'is-closed'}`}
      aria-label={t.paletteTitle}
    >
      <div className="px-3.5 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
        <h2 className="text-[12.5px] font-semibold tracking-wide text-[var(--ink-primary)] m-0">
          {t.paletteTitle}
        </h2>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden h-7 w-7 rounded inline-flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] cursor-pointer"
          aria-label="Close"
        >
          <X size={15} />
        </button>
      </div>

      <div className="p-2.5 border-b border-[var(--border-hairline)]">
        <div className="relative">
          <Search
            size={13}
            className="absolute top-1/2 -translate-y-1/2 start-2.5 text-[var(--ink-muted)] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchNodes}
            aria-label={t.searchNodes}
            className="w-full h-8 ps-8 pe-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[12.5px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4">
        {grouped.map(({ category, items }) => {
          const catMeta = CATEGORY_META[category];
          return (
            <section key={category} aria-label={catMeta.label[locale]}>
              <div className="flex items-center gap-2 px-1.5 mb-1.5">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: catMeta.colorVar }}
                  aria-hidden="true"
                />
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] m-0">
                  {catMeta.label[locale]}
                </h3>
              </div>
              <ul className="list-none m-0 p-0 divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-md bg-[var(--surface-elevated)] overflow-hidden">
                {items.map((def) => (
                  <li key={def.typeId}>
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/byteloom-node', def.typeId);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => {
                        onAddNode(def.typeId);
                        onCloseMobile();
                      }}
                      className="w-full text-start px-2.5 py-2 flex items-center gap-2.5 hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer group"
                      title={def.shortDesc[locale]}
                    >
                      <span
                        className="w-6 h-6 rounded flex items-center justify-center shrink-0"
                        style={{
                          color: catMeta.colorVar,
                          background: 'var(--surface-subtle)',
                        }}
                      >
                        <IconGlyph name={def.icon} size={13} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] font-medium text-[var(--ink-primary)] truncate">
                          {def.label[locale]}
                        </div>
                      </div>
                      <Plus
                        size={13}
                        className="text-[var(--ink-muted)] group-hover:text-[var(--accent)] shrink-0 transition-colors"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="px-3 py-2 border-t border-[var(--border-hairline)] text-[11px] text-[var(--ink-muted)]">
        {t.addNodeHint}
      </div>
    </aside>
  );
}
