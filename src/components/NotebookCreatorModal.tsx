import React, { useMemo } from 'react';
import {
  BookHeart,
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Compass,
  Grid3x3,
  LayoutTemplate,
  Plus,
  Rows3,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  NotebookCoverId,
  NotebookFolder,
  PageTemplate,
  PageTheme,
} from '../types/notebook';
import { NOTEBOOK_COVERS } from '../utils/bookshelf';
import {
  PAGE_SIZE_PRESETS,
  PageOrientation,
  PageSizeId,
  formatPageSizeSummary,
  getDimensionsForPreset,
  getPresetById,
} from '../utils/pageSizes';
import { NotebookCoverArt } from './NotebookCoverArt';
import { StudioSelect, StudioSelectOption } from './StudioSelect';

const TEMPLATE_OPTIONS: Array<StudioSelectOption<PageTemplate>> = [
  { value: 'dotted', label: 'Dotted Grid', icon: <Grid3x3 className="w-3.5 h-3.5" /> },
  { value: 'ruled', label: 'Ruled Lines', icon: <Rows3 className="w-3.5 h-3.5" /> },
  { value: 'grid', label: 'Square Grid', icon: <Grid3x3 className="w-3.5 h-3.5" /> },
  { value: 'cornell', label: 'Cornell Notes', icon: <LayoutTemplate className="w-3.5 h-3.5" /> },
  { value: 'planner', label: 'Daily Planner', icon: <CalendarClock className="w-3.5 h-3.5" /> },
  { value: 'weekly', label: 'Weekly Spread', icon: <CalendarDays className="w-3.5 h-3.5" /> },
  { value: 'journal', label: 'Daily Journal', icon: <BookHeart className="w-3.5 h-3.5" /> },
  { value: 'journal-planner', label: 'Time-Block & Habits', icon: <CalendarClock className="w-3.5 h-3.5" /> },
  { value: 'diary', label: 'Classic Dated Diary', icon: <BookHeart className="w-3.5 h-3.5" /> },
  { value: 'mindfulness', label: 'Mindfulness Check-In', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { value: 'habit', label: 'Habit Tracker', icon: <CheckSquare className="w-3.5 h-3.5" /> },
  { value: 'meeting', label: 'Meeting Notes', icon: <ClipboardList className="w-3.5 h-3.5" /> },
  { value: 'engineering', label: 'Engineering Grid', icon: <Compass className="w-3.5 h-3.5" /> },
  { value: 'study', label: 'Study Recall', icon: <BookOpenCheck className="w-3.5 h-3.5" /> },
  { value: 'blank', label: 'Blank Page', icon: <Square className="w-3.5 h-3.5" /> },
];

const PageAspectGlyph: React.FC<{ ratio: number }> = ({ ratio }) => {
  const w = ratio >= 1 ? 13 : Math.max(7, Math.round(13 * ratio));
  const h = ratio >= 1 ? Math.max(7, Math.round(13 / ratio)) : 13;
  return (
    <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
      <rect
        x={(16 - w) / 2}
        y={(16 - h) / 2}
        width={w}
        height={h}
        rx="1.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
      />
    </svg>
  );
};

interface NotebookCreatorModalProps {
  title: string;
  onChangeTitle: (val: string) => void;
  template: PageTemplate;
  onChangeTemplate: (val: PageTemplate) => void;
  theme: PageTheme;
  onChangeTheme: (val: PageTheme) => void;
  customColor: string;
  onChangeCustomColor: (val: string) => void;
  pageSizeId: PageSizeId;
  onChangePageSizeId: (val: PageSizeId) => void;
  orientation: PageOrientation;
  onChangeOrientation: (val: PageOrientation) => void;
  coverId: NotebookCoverId;
  onChangeCoverId: (val: NotebookCoverId) => void;
  folderId: string;
  onChangeFolderId: (val: string) => void;
  folders: NotebookFolder[];
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  onBrowseTemplates?: () => void;
}

export const NotebookCreatorModal: React.FC<NotebookCreatorModalProps> = ({
  title,
  onChangeTitle,
  template,
  onChangeTemplate,
  theme,
  onChangeTheme,
  customColor,
  onChangeCustomColor,
  pageSizeId,
  onChangePageSizeId,
  orientation,
  onChangeOrientation,
  coverId,
  onChangeCoverId,
  folderId,
  onChangeFolderId,
  folders,
  onSubmit,
  onCancel,
  onBrowseTemplates,
}) => {
  const themeOptions = useMemo<Array<StudioSelectOption<PageTheme>>>(
    () => [
      { value: 'pitch-black', label: 'Pitch Black', swatch: '#07090d' },
      { value: 'dark-slate', label: 'Dark Slate', swatch: '#131926' },
      { value: 'warm-paper', label: 'Warm Paper', swatch: '#fbf6ec' },
      { value: 'pure-white', label: 'Pure White', swatch: '#ffffff' },
      {
        value: 'custom',
        label: 'Custom Color...',
        swatch:
          theme === 'custom'
            ? customColor
            : 'conic-gradient(from 90deg, #38bdf8, #a855f7, #f43f5e, #f59e0b, #10b981, #38bdf8)',
      },
    ],
    [theme, customColor]
  );

  const pageSizeOptions = useMemo<Array<StudioSelectOption<PageSizeId>>>(
    () =>
      PAGE_SIZE_PRESETS.map((preset) => {
        const dims = getDimensionsForPreset(preset.id);
        return {
          value: preset.id,
          label: preset.label,
          hint: preset.dimensionHint,
          icon: <PageAspectGlyph ratio={dims.width / dims.height} />,
        };
      }),
    []
  );

  const folderSelectOptions = useMemo<Array<StudioSelectOption<string>>>(
    () => [
      { value: '', label: 'Unfiled (All Notes)' },
      ...folders.map((f) => ({
        value: f.id,
        label: f.name,
        swatch: f.color,
      })),
    ],
    [folders]
  );

  const selectedPreset = getPresetById(pageSizeId);
  const resolvedDims = getDimensionsForPreset(pageSizeId, orientation);
  const activeCoverPreset = NOTEBOOK_COVERS.find((c) => c.id === coverId) ?? NOTEBOOK_COVERS[0];

  return (
    <section
      data-testid="bookshelf-creator-panel"
      className="p-5 rounded-2xl bg-[var(--studio-card)] border border-[var(--studio-accent-ring)] shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Create New Notebook
        </h3>
        <div className="flex items-center gap-2">
          {onBrowseTemplates && (
            <button
              type="button"
              data-testid="creator-browse-templates-btn"
              onClick={onBrowseTemplates}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--studio-accent-soft)] hover:opacity-90 text-[var(--studio-accent-text)] text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ready-Made Templates</span>
            </button>
          )}
          <button
            type="button"
            aria-label="Cancel notebook creation"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <form onSubmit={onSubmit} className="grid grid-cols-1 lg:grid-cols-[170px_1fr] gap-5 items-start">
        <div className="mx-auto w-[140px] lg:w-full">
          <NotebookCoverArt
            title={title.trim() || 'Untitled Notebook'}
            cover={activeCoverPreset}
            pageTheme={theme}
            customBgColor={customColor}
            template={template}
            pageCount={1}
          />
        </div>

        <div className="space-y-3.5 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              autoFocus
              data-testid="bookshelf-new-title-input"
              aria-label="New notebook title"
              placeholder="Notebook title (e.g. Organic Chemistry)"
              value={title}
              onChange={(e) => onChangeTitle(e.target.value)}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl text-sm bg-zinc-100/90 dark:bg-[#1b2130] border border-zinc-200 dark:border-white/[0.09] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-sky-500"
            />
            <StudioSelect
              ariaLabel="Assign folder"
              testId="bookshelf-new-folder-select"
              value={folderId}
              options={folderSelectOptions}
              onChange={onChangeFolderId}
            />
          </div>

          {/* Cover Swatches */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Hardcover Style · {activeCoverPreset.label}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                {activeCoverPreset.category}
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {NOTEBOOK_COVERS.map((cov) => {
                const selected = cov.id === coverId;
                return (
                  <button
                    key={cov.id}
                    type="button"
                    data-testid={`cover-option-${cov.id}`}
                    aria-label={`Cover style ${cov.label}`}
                    aria-pressed={selected}
                    title={cov.label}
                    onClick={() => onChangeCoverId(cov.id)}
                    className={`relative rounded-lg p-1 transition-all ${
                      selected
                        ? 'ring-2 ring-[var(--studio-accent)] bg-[var(--studio-accent-soft)] scale-105'
                        : 'hover:scale-105 opacity-90 hover:opacity-100'
                    }`}
                  >
                    <div className="w-full">
                      <NotebookCoverArt
                        title=""
                        cover={cov}
                        pageTheme={theme}
                        customBgColor={customColor}
                        template={template}
                        compact
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <StudioSelect
              ariaLabel="Default template"
              label="Template"
              testId="library-template-select"
              value={template}
              options={TEMPLATE_OPTIONS}
              onChange={onChangeTemplate}
            />
            <StudioSelect
              ariaLabel="Default paper theme"
              label="Paper"
              testId="library-theme-select"
              value={theme}
              options={themeOptions}
              onChange={onChangeTheme}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Page Size
              </span>
              <span
                data-testid="library-size-readout"
                className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500"
              >
                {formatPageSizeSummary(resolvedDims.width, resolvedDims.height)}
              </span>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="flex-1 min-w-[180px]">
                <StudioSelect
                  ariaLabel="Default page size"
                  testId="library-size-select"
                  value={pageSizeId}
                  options={pageSizeOptions}
                  onChange={(id) => {
                    onChangePageSizeId(id);
                    onChangeOrientation(getPresetById(id).defaultOrientation);
                  }}
                />
              </div>
              <div
                role="group"
                aria-label="New notebook page orientation"
                className="flex items-center gap-0.5 p-0.5 rounded-xl bg-zinc-100/90 dark:bg-[#1b2130] border border-zinc-200 dark:border-white/[0.09] shrink-0"
              >
                <button
                  type="button"
                  data-testid="library-orientation-portrait"
                  aria-label="Portrait orientation"
                  aria-pressed={!selectedPreset.isSquare && orientation === 'portrait'}
                  disabled={selectedPreset.isSquare}
                  onClick={() => onChangeOrientation('portrait')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-35 ${
                    !selectedPreset.isSquare && orientation === 'portrait'
                      ? 'bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  Portrait
                </button>
                <button
                  type="button"
                  data-testid="library-orientation-landscape"
                  aria-label="Landscape orientation"
                  aria-pressed={!selectedPreset.isSquare && orientation === 'landscape'}
                  disabled={selectedPreset.isSquare}
                  onClick={() => onChangeOrientation('landscape')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-35 ${
                    !selectedPreset.isSquare && orientation === 'landscape'
                      ? 'bg-white dark:bg-white/[0.12] text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  Landscape
                </button>
              </div>
            </div>
          </div>

          {theme === 'custom' && (
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-100/90 dark:bg-[#1b2130] border border-zinc-200 dark:border-white/[0.09] cursor-pointer">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
                Custom page color
              </span>
              <span className="flex items-center gap-2">
                <span className="text-xs font-mono tabular-nums text-zinc-500">{customColor}</span>
                <input
                  type="color"
                  aria-label="New notebook custom page color"
                  value={customColor}
                  onChange={(e) => onChangeCustomColor(e.target.value)}
                  className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                />
              </span>
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="bookshelf-create-submit-btn"
              className="min-h-[40px] flex items-center gap-2 px-5 py-2 rounded-xl bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[var(--studio-accent-fg)] text-xs font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Create &amp; Open</span>
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};
