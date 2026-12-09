import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, SlidersHorizontal } from 'lucide-react';
import { NotePage, PageTheme } from '../types/notebook';
import { getCoverPresetById, NOTEBOOK_COVERS } from '../utils/bookshelf';
import {
  NOTEBOOK_PRESETS,
  NOTEBOOK_PRESET_CATEGORIES,
  NotebookPreset,
  NotebookPresetCategory,
} from '../utils/notebookPresets';
import { getDimensionsForPreset, getPresetById as getPageSizePresetById } from '../utils/pageSizes';
import { PageBackground } from './PageBackground';

interface TemplateGallerySectionProps {
  searchQuery?: string;
  onUsePreset: (preset: NotebookPreset, themeOverride?: PageTheme) => void;
  onCustomizePreset: (preset: NotebookPreset, themeOverride?: PageTheme) => void;
}

const PAPER_TONE_OVERRIDES: Array<{
  id: 'default' | Exclude<PageTheme, 'custom'>;
  label: string;
  swatch?: string;
}> = [
  { id: 'default', label: 'Kit Default' },
  { id: 'warm-paper', label: 'Warm Paper', swatch: '#fbf6ec' },
  { id: 'pure-white', label: 'Pure White', swatch: '#ffffff' },
  { id: 'dark-slate', label: 'Dark Slate', swatch: '#131926' },
  { id: 'pitch-black', label: 'Pitch Black', swatch: '#07090d' },
];

export const TemplateGallerySection: React.FC<TemplateGallerySectionProps> = ({
  searchQuery = '',
  onUsePreset,
  onCustomizePreset,
}) => {
  const [category, setCategory] = useState<NotebookPresetCategory>('all');
  const [toneOverride, setToneOverride] = useState<'default' | Exclude<PageTheme, 'custom'>>(
    'default'
  );

  const visiblePresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return NOTEBOOK_PRESETS.filter((preset) => {
      if (category !== 'all' && preset.category !== category) return false;
      if (!q) return true;
      return (
        preset.title.toLowerCase().includes(q) ||
        preset.description.toLowerCase().includes(q) ||
        preset.category.toLowerCase().includes(q) ||
        preset.pages.some((p) => p.label.toLowerCase().includes(q))
      );
    });
  }, [category, searchQuery]);

  return (
    <section data-testid="template-gallery-section" className="space-y-5 pb-8">
      {/* Category & Paper Tone Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Template categories"
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--studio-card)] border border-[var(--studio-border)]"
        >
          {NOTEBOOK_PRESET_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`template-cat-${cat.id}`}
                onClick={() => setCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--studio-accent)] text-[var(--studio-accent-fg)] font-semibold shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Preview paper tone"
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--studio-card)] border border-[var(--studio-border)]"
        >
          {PAPER_TONE_OVERRIDES.map((tone) => {
            const active = toneOverride === tone.id;
            return (
              <button
                key={tone.id}
                type="button"
                data-testid={`template-tone-${tone.id}`}
                aria-pressed={active}
                onClick={() => setToneOverride(tone.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--studio-accent-soft)] text-[var(--studio-accent-text)] font-semibold'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {tone.swatch && (
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[3px] border border-black/25 dark:border-white/25 shrink-0"
                    style={{ backgroundColor: tone.swatch }}
                  />
                )}
                <span>{tone.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visiblePresets.length === 0 ? (
        <div className="py-14 px-4 text-center rounded-2xl border border-dashed border-[var(--studio-border)] bg-[var(--studio-card)]/60 space-y-2">
          <p className="font-display text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            No matching templates
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Try switching back to All Kits or clearing your search.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {visiblePresets.map((preset) => {
            const effectiveTheme: PageTheme =
              toneOverride === 'default' ? preset.defaultTheme : toneOverride;
            const cover = getCoverPresetById(preset.coverId) ?? NOTEBOOK_COVERS[0];
            const dims = getDimensionsForPreset(preset.pageSizeId, preset.orientation);
            const sizePreset = getPageSizePresetById(preset.pageSizeId);
            const isLandscape = dims.width > dims.height;

            const previewPage: NotePage = {
              id: `preview-${preset.id}-${effectiveTheme}`,
              width: dims.width,
              height: dims.height,
              template: preset.pages[0]?.template ?? preset.defaultTemplate,
              theme: effectiveTheme,
              strokes: [],
              images: [],
            };

            const boxW = isLandscape ? 148 : 112;
            const boxH = Math.round((dims.height / dims.width) * boxW);

            return (
              <article
                key={preset.id}
                data-testid={`template-card-${preset.id}`}
                className="group rounded-2xl bg-[var(--studio-card)] border border-[var(--studio-border)] hover:border-[var(--studio-accent-ring)] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-5 transition-colors shadow-sm"
              >
                {/* Live Vector Spread Preview + Hardcover Spine Accent */}
                <div className="shrink-0 flex items-center justify-center sm:items-start">
                  <div className="relative flex items-stretch">
                    {/* Hardcover Spine */}
                    <div
                      aria-hidden="true"
                      style={{
                        background: cover.surfaceGradient,
                        borderColor: cover.plateBorder,
                      }}
                      className="w-3.5 rounded-l-md border-y border-l shadow-sm shrink-0"
                    />
                    {/* Live Vector Page Preview */}
                    <div
                      className="relative rounded-r-lg overflow-hidden border border-black/15 dark:border-white/15 shadow-md"
                      style={{ width: `${boxW}px`, height: `${boxH}px` }}
                    >
                      <PageBackground
                        page={previewPage}
                        zoom={1}
                        isThumbnail
                        idPrefix={`tpl-gallery-${preset.id}`}
                      />
                    </div>
                  </div>
                </div>

                {/* Details & Quick Actions */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--studio-accent-text)] tabular-nums">
                      {preset.category} · {preset.pages.length} Pages · {sizePreset.label}{' '}
                      {preset.orientation === 'landscape' ? 'Landscape' : 'Portrait'}
                    </div>
                    <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
                      {preset.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {preset.description}
                    </p>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-300 pt-0.5 leading-snug">
                      <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                        Includes:{' '}
                      </span>
                      {preset.pages.map((p) => p.label).join(' · ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid={`use-template-${preset.id}`}
                      onClick={() =>
                        onUsePreset(
                          preset,
                          toneOverride === 'default' ? undefined : toneOverride
                        )
                      }
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Use Template</span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-80" />
                    </button>

                    <button
                      type="button"
                      data-testid={`customize-template-${preset.id}`}
                      onClick={() =>
                        onCustomizePreset(
                          preset,
                          toneOverride === 'default' ? undefined : toneOverride
                        )
                      }
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--studio-elevated)] hover:opacity-90 border border-[var(--studio-border)] text-zinc-700 dark:text-zinc-200 text-xs font-medium transition-colors whitespace-nowrap"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--studio-accent-text)]" />
                      <span>Customize</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
