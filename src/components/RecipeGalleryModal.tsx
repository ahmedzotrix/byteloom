import { useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, Play, Search, X } from 'lucide-react';
import { BUILTIN_RECIPES } from '../engine/recipes';
import { NODE_MAP } from '../engine/registry';
import type { Locale, RecipeTag } from '../engine/types';
import { UI_COPY } from '../i18n/translations';

interface RecipeGalleryModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onLoadAndRun: (recipeId: string) => void;
}

const TAGS: Array<{ id: 'all' | RecipeTag; label: Record<Locale, string> }> = [
  { id: 'all', label: { en: 'All (12)', ar: 'الكل (12)' } },
  { id: 'routing', label: { en: 'Routing', ar: 'التوجيه' } },
  { id: 'images', label: { en: 'Images & GIF', ar: 'الصور و GIF' } },
  { id: 'pdf', label: { en: 'PDF', ar: 'PDF' } },
  { id: 'data', label: { en: 'SQL & Data', ar: 'SQL والبيانات' } },
  { id: 'privacy', label: { en: 'Privacy', ar: 'الخصوصية' } },
  { id: 'crypto', label: { en: 'Vaults', ar: 'الخزائن' } },
  { id: 'media', label: { en: 'Audio & QR', ar: 'الصوت و QR' } },
];

export function RecipeGalleryModal({
  open,
  locale,
  onClose,
  onLoadAndRun,
}: RecipeGalleryModalProps) {
  const t = UI_COPY[locale];
  const [selectedTag, setSelectedTag] = useState<'all' | RecipeTag>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BUILTIN_RECIPES.filter((r) => {
      if (selectedTag !== 'all' && r.tag !== selectedTag) return false;
      if (!q) return true;
      return (
        r.name.en.toLowerCase().includes(q) ||
        r.name.ar.includes(q) ||
        r.description.en.toLowerCase().includes(q) ||
        r.description.ar.includes(q)
      );
    });
  }, [search, selectedTag]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.galleryTitle}
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[860px] max-h-[86vh] rounded-xl border border-[var(--border-strong)] bg-[var(--surface-panel)] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--ink-primary)] m-0">
              {t.galleryTitle}
            </h2>
            <p className="text-[12.5px] text-[var(--ink-secondary)] m-0 mt-1">
              {t.gallerySub}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://github.com/ahmedzotrix/byteloom/blob/main/CONTRIBUTING.md"
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-panel)] hover:bg-[var(--surface-subtle)] text-[12px] font-medium text-[var(--ink-primary)] inline-flex items-center gap-1.5"
            >
              <ExternalLink size={12} aria-hidden="true" />
              <span>{t.submitRecipe}</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 rounded-md inline-flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] cursor-pointer"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Search + Tag Filters */}
        <div className="px-5 py-3 border-b border-[var(--border-hairline)] flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              size={14}
              className="absolute top-1/2 -translate-y-1/2 start-2.5 text-[var(--ink-muted)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.gallerySearchPlaceholder}
              className="w-full h-8 ps-8 pe-3 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[12.5px] text-[var(--ink-primary)]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {TAGS.map((tg) => (
              <button
                key={tg.id}
                type="button"
                onClick={() => setSelectedTag(tg.id)}
                className={`h-7 px-2.5 rounded-md border text-[11.5px] font-medium cursor-pointer transition-colors ${
                  selectedTag === tg.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {tg.label[locale]}
              </button>
            ))}
          </div>
        </div>

        {/* Recipe List */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((recipe) => {
            const chain = recipe.nodes
              .filter((n) => !NODE_MAP[n.typeId]?.isAnnotation)
              .map((n) => NODE_MAP[n.typeId]?.label[locale] ?? n.typeId);

            return (
              <div
                key={recipe.id}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3.5 flex flex-col justify-between gap-3 hover:border-[var(--border-strong)] transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[13.5px] font-semibold text-[var(--ink-primary)] m-0">
                      {recipe.name[locale]}
                    </h3>
                    <span
                      dir={locale === 'ar' ? 'rtl' : 'ltr'}
                      className="mono text-[10.5px] px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] text-[var(--ink-secondary)] shrink-0"
                    >
                      {locale === 'ar' ? `${chain.length} عُقد` : `${chain.length} nodes`}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--ink-secondary)] m-0 leading-relaxed">
                    {recipe.description[locale]}
                  </p>
                  <div className="flex flex-wrap items-center gap-1 pt-1">
                    {chain.slice(0, 4).map((step, i) => (
                      <span key={i} className="inline-flex items-center gap-1 text-[10.5px] text-[var(--ink-muted)]">
                        <span className="px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] text-[var(--ink-secondary)]">
                          {step}
                        </span>
                        {i < Math.min(chain.length, 4) - 1 && (
                          <ArrowRight size={10} className="rtl:rotate-180 opacity-60" aria-hidden="true" />
                        )}
                      </span>
                    ))}
                    {chain.length > 4 && (
                      <span className="mono text-[10.5px] text-[var(--ink-muted)]">+{chain.length - 4}</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLoadAndRun(recipe.id);
                  }}
                  className="h-8 px-3 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Play size={12} fill="currentColor" aria-hidden="true" />
                  <span>{t.loadAndRun}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
