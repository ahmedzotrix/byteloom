import { useRef } from 'react';
import {
  BookmarkPlus,
  Check,
  Command,
  Download,
  ExternalLink,
  Github,
  Globe,
  Layers,
  LayoutGrid,
  LayoutList,
  Moon,
  Play,
  Redo2,
  Share2,
  ShieldCheck,
  Sliders,
  Square,
  Sun,
  Undo2,
  Upload,
  Zap,
} from 'lucide-react';
import { BUILTIN_RECIPES, type SavedLocalRecipe } from '../engine/recipes';
import type { Locale, ThemeMode } from '../engine/types';
import { UI_COPY } from '../i18n/translations';

interface TopBarProps {
  locale: Locale;
  theme: ThemeMode;
  activeRecipeId: string;
  savedRecipes: SavedLocalRecipe[];
  isRunning: boolean;
  liveMode: boolean;
  embedMode: boolean;
  canInstallPwa: boolean;
  copiedLink: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onSelectRecipe: (recipeId: string) => void;
  onRunPipeline: () => void;
  onCancelPipeline: () => void;
  onToggleLiveMode: () => void;
  onOpenGallery: () => void;
  onInstallPwa: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onAutoLayout: () => void;
  onSaveLocal: () => void;
  onOpenCommandPalette: () => void;
  onShareLink: () => void;
  onExportJson: () => void;
  onImportJson: (text: string) => void;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
  onToggleMobilePalette: () => void;
  onToggleMobileInspector: () => void;
}

export function TopBar({
  locale,
  theme,
  activeRecipeId,
  savedRecipes,
  isRunning,
  liveMode,
  embedMode,
  canInstallPwa,
  copiedLink,
  canUndo,
  canRedo,
  onSelectRecipe,
  onRunPipeline,
  onCancelPipeline,
  onToggleLiveMode,
  onOpenGallery,
  onInstallPwa,
  onUndo,
  onRedo,
  onAutoLayout,
  onSaveLocal,
  onOpenCommandPalette,
  onShareLink,
  onExportJson,
  onImportJson,
  onToggleTheme,
  onToggleLocale,
  onToggleMobilePalette,
  onToggleMobileInspector,
}: TopBarProps) {
  const t = UI_COPY[locale];
  const importRef = useRef<HTMLInputElement>(null);

  return (
    <header className="bl-topbar">
      {/* Start Cluster: Brand + Recipe Switcher + Run/Stop */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 w-full sm:w-auto sm:flex-1">
        <div className="flex items-center gap-2 shrink-0">
          <svg
            width="24"
            height="24"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="64" height="64" rx="12" fill="#25272B" />
            <path
              d="M16 20H30C35.5 20 39 23.2 39 28C39 32.8 35.5 36 30 36H22"
              stroke="#F5F4F0"
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <path
              d="M22 36H34C40 36 44 39.5 44 45C44 48 42.5 50 40 51"
              stroke="#F5F4F0"
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <circle cx="16" cy="20" r="5" fill="#D64B24" />
            <circle cx="48" cy="20" r="4.5" fill="#60A5FA" />
            <circle cx="48" cy="44" r="4.5" fill="#4ADE80" />
            <path d="M35 36C41 36 43 44 48 44" stroke="#D64B24" strokeWidth="3.8" strokeLinecap="round" />
          </svg>
          <div className="flex items-baseline gap-1.5">
            <h1 className="text-[15px] font-semibold tracking-tight text-[var(--header-ink)] m-0 leading-none">
              ByteLoom
            </h1>
            <span dir="ltr" className="hidden xl:inline mono text-[10.5px] text-[var(--header-muted)] leading-none">
              v3.0
            </span>
          </div>
        </div>

        <div className="h-5 w-px bg-[var(--header-border)] shrink-0 bl-hide-sm" aria-hidden="true" />

        <label className="flex items-center flex-1 sm:flex-initial min-w-0">
          <span className="sr-only">{t.recipes}</span>
          <select
            aria-label={t.recipes}
            value={activeRecipeId}
            onChange={(e) => onSelectRecipe(e.target.value)}
            className="h-8 w-full min-w-0 sm:w-[210px] rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] px-2 sm:px-2.5 text-[12px] font-medium text-[var(--header-ink)] cursor-pointer hover:border-[#4B4F58] transition-colors truncate"
          >
            <optgroup label={t.recipes}>
              {BUILTIN_RECIPES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name[locale]}
                </option>
              ))}
            </optgroup>
            {savedRecipes.length > 0 && (
              <optgroup label={t.savedRecipesGroup}>
                {savedRecipes.map((sr) => (
                  <option key={sr.id} value={`saved:${sr.id}`}>
                    {sr.title}
                  </option>
                ))}
              </optgroup>
            )}
            {activeRecipeId === 'custom' && (
              <option value="custom">
                {locale === 'ar' ? 'وصفة مخصصة' : 'Custom Pipeline'}
              </option>
            )}
          </select>
        </label>

        {isRunning ? (
          <button
            type="button"
            onClick={onCancelPipeline}
            className="h-8 px-3 rounded-md bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          >
            <Square size={11} fill="currentColor" aria-hidden="true" />
            <span>{t.cancelRun}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onRunPipeline}
            className="h-8 px-2.5 sm:px-3.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-[12px] sm:text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          >
            <Play size={13} fill="currentColor" aria-hidden="true" />
            <span>{t.runPipeline}</span>
          </button>
        )}

        {/* v3 Pro Controls (Hidden in Embed Mode) */}
        {!embedMode && (
          <div className="hidden lg:flex items-center gap-1 ms-0.5">
            <button
              type="button"
              onClick={onToggleLiveMode}
              aria-pressed={liveMode}
              className={`h-8 px-2 rounded-md border text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                liveMode
                  ? 'border-[#4ADE80] bg-[#132A1C] text-[#86EFAC]'
                  : 'border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-muted)] hover:text-[var(--header-ink)]'
              }`}
              title={t.liveMode}
            >
              <Zap size={12} aria-hidden="true" />
              <span className="hidden xl:inline">{t.liveMode}</span>
            </button>

            <button
              type="button"
              onClick={onOpenGallery}
              className="h-8 px-2 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-ink)] text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title={t.galleryTitle}
            >
              <LayoutList size={13} aria-hidden="true" />
              <span className="hidden xl:inline">{t.galleryBtn}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="h-8 px-2 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-muted)] hover:text-[var(--header-ink)] text-[11.5px] inline-flex items-center gap-1 cursor-pointer transition-colors"
              title={`${t.commandPalette} (Ctrl+K)`}
              aria-label={t.commandPalette}
            >
              <Command size={12} aria-hidden="true" />
              <span dir="ltr" className="mono text-[10.5px]">Ctrl+K</span>
            </button>

            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="h-8 w-7 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] disabled:opacity-35 text-[var(--header-ink)] inline-flex items-center justify-center cursor-pointer transition-colors"
              title={`${t.undo} (Ctrl+Z)`}
              aria-label={t.undo}
            >
              <Undo2 size={13} />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="h-8 w-7 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] disabled:opacity-35 text-[var(--header-ink)] inline-flex items-center justify-center cursor-pointer transition-colors"
              title={`${t.redo} (Ctrl+Shift+Z)`}
              aria-label={t.redo}
            >
              <Redo2 size={13} />
            </button>
            <button
              type="button"
              onClick={onAutoLayout}
              className="h-8 w-7 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-ink)] inline-flex items-center justify-center cursor-pointer transition-colors"
              title={t.autoLayout}
              aria-label={t.autoLayout}
            >
              <LayoutGrid size={13} />
            </button>
            <button
              type="button"
              onClick={onSaveLocal}
              className="h-8 w-7 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-ink)] inline-flex items-center justify-center cursor-pointer transition-colors"
              title={t.saveRecipe}
              aria-label={t.saveRecipe}
            >
              <BookmarkPlus size={13} />
            </button>
          </div>
        )}
      </div>

      {/* End Cluster */}
      <div className="flex items-center gap-1.5 shrink-0">
        {embedMode ? (
          <a
            href={window.location.href.replace(/[?&]embed=1/, '')}
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 px-2.5 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] text-[var(--header-ink)] text-[12px] font-medium inline-flex items-center gap-1.5"
          >
            <ExternalLink size={12} />
            <span>{t.openFullStudio}</span>
          </a>
        ) : (
          <>
            <div
              className="hidden 2xl:inline-flex items-center gap-1.5 h-7 px-2.5 rounded border border-[var(--header-border)] bg-[var(--header-surface)] text-[11px] font-medium text-[#86EFAC] mono"
              title={t.privacyBadge}
            >
              <ShieldCheck size={13} aria-hidden="true" />
              <span>{t.privacyBadge}</span>
            </div>

            {canInstallPwa && (
              <button
                type="button"
                onClick={onInstallPwa}
                className="hidden xl:inline-flex h-8 px-2.5 rounded-md border border-[#4ADE80]/50 bg-[#132A1C] text-[#86EFAC] text-[11.5px] font-semibold items-center gap-1 cursor-pointer"
              >
                <Download size={12} />
                <span>{t.installApp}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onShareLink}
              className="h-8 px-2.5 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-ink)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title={t.shareRecipe}
            >
              {copiedLink ? <Check size={13} className="text-[#4ADE80]" /> : <Share2 size={13} />}
              <span className="hidden 2xl:inline">{copiedLink ? t.copiedLink : t.shareRecipe}</span>
            </button>

            <button
              type="button"
              onClick={onExportJson}
              className="h-8 w-8 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-ink)] inline-flex items-center justify-center cursor-pointer transition-colors bl-hide-sm"
              title={t.exportJson}
              aria-label={t.exportJson}
            >
              <Download size={14} />
            </button>

            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="h-8 w-8 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-ink)] inline-flex items-center justify-center cursor-pointer transition-colors bl-hide-sm"
              title={t.importJson}
              aria-label={t.importJson}
            >
              <Upload size={14} />
            </button>
            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const text = await file.text();
                onImportJson(text);
                e.target.value = '';
              }}
            />

            <div className="h-5 w-px bg-[var(--header-border)] mx-0.5 bl-hide-sm" aria-hidden="true" />

            <button
              type="button"
              onClick={onToggleLocale}
              className="h-8 px-2.5 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-ink)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              aria-label={t.switchLang}
            >
              <Globe size={13} aria-hidden="true" />
              <span>{t.switchLang}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="h-8 w-8 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-ink)] inline-flex items-center justify-center cursor-pointer transition-colors"
              title={theme === 'light' ? t.switchThemeDark : t.switchThemeLight}
              aria-label={theme === 'light' ? t.switchThemeDark : t.switchThemeLight}
            >
              {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
            </button>

            <a
              href="https://github.com/ahmedzotrix/byteloom"
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 w-8 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] hover:bg-[#31343A] text-[var(--header-ink)] inline-flex items-center justify-center transition-colors bl-hide-sm"
              title={t.openGitHub}
              aria-label={t.openGitHub}
            >
              <Github size={14} />
            </a>

            <button
              type="button"
              onClick={onToggleMobilePalette}
              className="lg:hidden h-8 px-2 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] text-[var(--header-ink)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Layers size={13} />
              <span>{t.mobileNodesBtn}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMobileInspector}
              className="lg:hidden h-8 px-2 rounded-md border border-[var(--header-border)] bg-[var(--header-surface)] text-[var(--header-ink)] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Sliders size={13} />
              <span>{t.mobileInspectorBtn}</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
