import {
  Notebook,
  NotebookCoverId,
  NotePage,
  PageTemplate,
  PageTheme,
  STANDARD_PAGE_HEIGHT,
  STANDARD_PAGE_WIDTH,
  StickyNoteColor,
} from '../types/notebook';
import { isDarkPageTheme } from './pageColor';
import {
  getDimensionsForPreset,
  PageOrientation,
  PageSizeId,
} from './pageSizes';
import { getTemplateMeta } from './pageTemplates';

export type NotebookPresetCategory = 'all' | 'planner' | 'journal' | 'study' | 'work';

export interface NotebookPresetPageSpec {
  label: string;
  template: PageTemplate;
  bookmarked?: boolean;
  starterTitle?: {
    content: string;
    x: number;
    y: number;
    width: number;
    fontSize?: number;
    cardStyle?: 'none' | 'tinted';
  };
  starterSticky?: {
    content: string;
    color: StickyNoteColor;
    x: number;
    y: number;
    width?: number;
    height?: number;
  };
}

export interface NotebookPreset {
  id: string;
  title: string;
  description: string;
  category: Exclude<NotebookPresetCategory, 'all'>;
  coverId: NotebookCoverId;
  defaultTheme: Exclude<PageTheme, 'custom'>;
  defaultTemplate: PageTemplate;
  pageSizeId: PageSizeId;
  orientation: PageOrientation;
  pages: NotebookPresetPageSpec[];
}

export const NOTEBOOK_PRESET_CATEGORIES: Array<{
  id: NotebookPresetCategory;
  label: string;
}> = [
  { id: 'all', label: 'All Kits' },
  { id: 'planner', label: 'Planners' },
  { id: 'journal', label: 'Journals' },
  { id: 'study', label: 'Study' },
  { id: 'work', label: 'Work' },
];

export const NOTEBOOK_PRESETS: NotebookPreset[] = [
  {
    id: 'preset-daily-weekly-planner',
    title: 'Daily & Weekly Planner',
    description:
      'Time-blocked daily schedule, 7-day weekly spread, monthly habit grid, and brain dump pages.',
    category: 'planner',
    coverId: 'amber-folio',
    defaultTheme: 'warm-paper',
    defaultTemplate: 'planner',
    pageSizeId: 'letter',
    orientation: 'portrait',
    pages: [
      {
        label: 'Weekly Overview',
        template: 'weekly',
        bookmarked: true,
        starterSticky: {
          content: 'Weekly Highlight:\nWrite your top 3 outcomes for this week on the bottom-right panel.',
          color: 'amber',
          x: 540,
          y: 785,
          width: 224,
          height: 112,
        },
      },
      {
        label: 'Daily Time-Block — Today',
        template: 'planner',
      },
      {
        label: 'Daily Time-Block — Tomorrow',
        template: 'planner',
      },
      {
        label: 'Monthly Habit Matrix',
        template: 'habit',
      },
      {
        label: 'Brain Dump & Sketches',
        template: 'dotted',
      },
    ],
  },
  {
    id: 'preset-mindful-journal',
    title: 'Mindful Reflection Journal',
    description:
      'Morning gratitude prompts, daily time-block spread, classic diary pages, and Stoic mindfulness check-ins.',
    category: 'journal',
    coverId: 'sage-cloth',
    defaultTheme: 'warm-paper',
    defaultTemplate: 'journal',
    pageSizeId: 'a5',
    orientation: 'portrait',
    pages: [
      {
        label: 'Morning & Evening Gratitude',
        template: 'journal',
        bookmarked: true,
      },
      {
        label: 'Daily Time-Block & Habits',
        template: 'journal-planner',
      },
      {
        label: 'Classic Dated Diary',
        template: 'diary',
      },
      {
        label: 'Mindfulness & Brain Dump',
        template: 'mindfulness',
      },
      {
        label: 'Freewrite & Letters',
        template: 'ruled',
        starterTitle: {
          content: 'Monthly Intention:\nSlow down, protect deep work hours, and note one small win each evening.',
          x: 92,
          y: 86,
          width: 390,
          fontSize: 13,
          cardStyle: 'tinted',
        },
      },
    ],
  },
  {
    id: 'preset-habit-wellness',
    title: '30-Day Habit & Wellness Log',
    description:
      'Full 31-day habit grid paired with daily energy routines, weekly check-ins, and reflection.',
    category: 'planner',
    coverId: 'terracotta-clay',
    defaultTheme: 'warm-paper',
    defaultTemplate: 'habit',
    pageSizeId: 'letter',
    orientation: 'landscape',
    pages: [
      {
        label: '31-Day Habit Matrix',
        template: 'habit',
        bookmarked: true,
        starterTitle: {
          content: 'Hydration · Movement · Reading · Deep Focus · Sleep 7.5h',
          x: 42,
          y: 120,
          width: 240,
          fontSize: 12,
          cardStyle: 'none',
        },
      },
      {
        label: 'Weekly Check-In',
        template: 'weekly',
      },
      {
        label: 'Daily Routine Plan',
        template: 'planner',
      },
      {
        label: 'Wellness Reflection',
        template: 'journal',
      },
    ],
  },
  {
    id: 'preset-academic-study-kit',
    title: 'Academic & Exam Study Kit',
    description:
      'Cornell lecture notes, active recall self-testing sheets, formula grid, and syllabus index.',
    category: 'study',
    coverId: 'midnight-indigo',
    defaultTheme: 'dark-slate',
    defaultTemplate: 'cornell',
    pageSizeId: 'letter',
    orientation: 'portrait',
    pages: [
      {
        label: 'Cornell Lecture Notes',
        template: 'cornell',
        bookmarked: true,
        starterSticky: {
          content: 'Study Tip:\nSummarize the main takeaway in the bottom bar within 24 hours of lecture.',
          color: 'sky',
          x: 540,
          y: 92,
          width: 220,
          height: 108,
        },
      },
      {
        label: 'Active Recall Practice',
        template: 'study',
      },
      {
        label: 'Formula & Concept Sheet',
        template: 'grid',
      },
      {
        label: 'Exam Study Schedule',
        template: 'weekly',
      },
    ],
  },
  {
    id: 'preset-meeting-action-book',
    title: 'Work & Meeting Action Book',
    description:
      'Structured meeting agendas with Owner/Due action tables, sprint priorities, and diagrams.',
    category: 'work',
    coverId: 'obsidian-linen',
    defaultTheme: 'pure-white',
    defaultTemplate: 'meeting',
    pageSizeId: 'letter',
    orientation: 'portrait',
    pages: [
      {
        label: 'Team Sync & Action Items',
        template: 'meeting',
        bookmarked: true,
      },
      {
        label: 'Project Review Notes',
        template: 'meeting',
      },
      {
        label: 'Weekly Sprint Roadmap',
        template: 'weekly',
      },
      {
        label: 'Architecture & Wireframes',
        template: 'dotted',
      },
    ],
  },
  {
    id: 'preset-bullet-studio',
    title: 'Bullet & Dot-Grid Studio',
    description:
      'Minimalist dot-grid spreads combined with weekly overviews, habit tracking, and index log.',
    category: 'journal',
    coverId: 'warm-sand',
    defaultTheme: 'warm-paper',
    defaultTemplate: 'dotted',
    pageSizeId: 'a5',
    orientation: 'portrait',
    pages: [
      {
        label: 'Key & Future Index',
        template: 'dotted',
        bookmarked: true,
        starterTitle: {
          content: 'INDEX & KEY\n• Task   ○ Event   – Note   ★ Priority   → Migrated',
          x: 42,
          y: 44,
          width: 460,
          fontSize: 13,
          cardStyle: 'tinted',
        },
      },
      {
        label: 'Weekly Spread',
        template: 'weekly',
      },
      {
        label: 'Habit Tracker',
        template: 'habit',
      },
      {
        label: 'Project Canvas',
        template: 'dotted',
      },
    ],
  },
  {
    id: 'preset-engineering-lab',
    title: 'Engineering & Lab Sketchbook',
    description:
      'Precision 5×5 title-block engineering sheets, dark-ink diagrams, and lab calculations.',
    category: 'study',
    coverId: 'cobalt-grid',
    defaultTheme: 'pitch-black',
    defaultTemplate: 'engineering',
    pageSizeId: 'a4',
    orientation: 'portrait',
    pages: [
      {
        label: 'System Schematic & Specs',
        template: 'engineering',
        bookmarked: true,
      },
      {
        label: 'Derivations & Proofs',
        template: 'grid',
      },
      {
        label: 'Lab Notes & Observations',
        template: 'cornell',
      },
      {
        label: 'Design Review Meeting',
        template: 'meeting',
      },
    ],
  },
  {
    id: 'preset-reading-book-log',
    title: 'Reading & Book Notes Log',
    description:
      'Capture favorite quotes, chapter summaries, and personal reflections for every book.',
    category: 'journal',
    coverId: 'plum-velvet',
    defaultTheme: 'warm-paper',
    defaultTemplate: 'cornell',
    pageSizeId: 'a5',
    orientation: 'portrait',
    pages: [
      {
        label: 'Reading Queue & Ratings',
        template: 'ruled',
        bookmarked: true,
        starterTitle: {
          content: 'Reading List\nTrack title, author, start/finish dates, and key takeaway.',
          x: 84,
          y: 84,
          width: 390,
          fontSize: 13,
          cardStyle: 'tinted',
        },
      },
      {
        label: 'Book Takeaways & Quotes',
        template: 'cornell',
      },
      {
        label: 'Personal Reflections',
        template: 'journal',
      },
    ],
  },
];

export function getPresetById(id: string): NotebookPreset | undefined {
  return NOTEBOOK_PRESETS.find((preset) => preset.id === id);
}

export type PageInsertPlacement = 'after-current' | 'end';

export interface InsertPagesResult {
  notebook: Notebook;
  insertedPages: NotePage[];
  insertIndex: number;
}

function makeUniqueToken(indexSuffix = 0): string {
  const nowPart = Date.now().toString(36);
  const randPart = Math.random().toString(36).slice(2, 6);
  return `${nowPart}-${randPart}-${indexSuffix}`;
}

export function resolveInsertIndex(
  pages: NotePage[],
  placement: PageInsertPlacement,
  anchorPageId?: string
): number {
  if (placement === 'end' || pages.length === 0) {
    return pages.length;
  }
  if (anchorPageId) {
    const idx = pages.findIndex((p) => p.id === anchorPageId);
    if (idx !== -1) {
      return idx + 1;
    }
  }
  return pages.length;
}

export function resolvePageInsertGeometry(
  notebook: Notebook,
  anchorPageId?: string,
  themeOverride?: PageTheme,
  customBgColorOverride?: string
): {
  width: number;
  height: number;
  theme: PageTheme;
  customBgColor?: string;
  refPage?: NotePage;
} {
  const refPage =
    (anchorPageId ? notebook.pages.find((p) => p.id === anchorPageId) : undefined) ??
    notebook.pages[notebook.pages.length - 1] ??
    notebook.pages[0];

  const width =
    refPage && !refPage.pdfRef
      ? refPage.width
      : notebook.defaultPageWidth ?? STANDARD_PAGE_WIDTH;
  const height =
    refPage && !refPage.pdfRef
      ? refPage.height
      : notebook.defaultPageHeight ?? STANDARD_PAGE_HEIGHT;

  const theme = themeOverride ?? refPage?.theme ?? notebook.defaultTheme;
  const customBgColor =
    themeOverride !== undefined
      ? themeOverride === 'custom'
        ? customBgColorOverride
        : undefined
      : theme === 'custom'
        ? refPage?.customBgColor ?? notebook.defaultCustomBgColor
        : undefined;

  return { width, height, theme, customBgColor, refPage };
}

export function buildPageFromPresetSpec(
  spec: NotebookPresetPageSpec,
  dims: { width: number; height: number },
  theme: PageTheme,
  customBgColor?: string,
  uidToken = makeUniqueToken(1),
  createdAt = Date.now()
): NotePage {
  const isDark = isDarkPageTheme(theme, customBgColor);
  const meta = getTemplateMeta(spec.template);

  const page: NotePage = {
    id: `page-${uidToken}`,
    width: dims.width,
    height: dims.height,
    template: spec.template,
    theme,
    customBgColor: theme === 'custom' ? customBgColor : undefined,
    lineSpacingPx: meta.defaultSpacingPx,
    marginLeftPx: meta.defaultMarginPx,
    strokes: [],
    images: [],
    label: spec.label,
    bookmarked: spec.bookmarked,
  };

  if (spec.starterTitle) {
    page.texts = [
      {
        id: `txt-${uidToken}`,
        content: spec.starterTitle.content,
        x: Math.min(spec.starterTitle.x, Math.max(24, dims.width - 220)),
        y: Math.min(spec.starterTitle.y, Math.max(24, dims.height - 100)),
        width: Math.min(spec.starterTitle.width, Math.max(180, dims.width - 72)),
        fontSize: spec.starterTitle.fontSize ?? 13,
        color: isDark ? '#f8fafc' : '#1e293b',
        cardStyle: spec.starterTitle.cardStyle ?? 'tinted',
        zIndex: 20,
      },
    ];
  }

  if (spec.starterSticky) {
    const sw = spec.starterSticky.width ?? 210;
    const sh = spec.starterSticky.height ?? 110;
    page.stickyNotes = [
      {
        id: `stk-${uidToken}`,
        content: spec.starterSticky.content,
        color: spec.starterSticky.color,
        x: Math.min(spec.starterSticky.x, Math.max(24, dims.width - sw - 24)),
        y: Math.min(spec.starterSticky.y, Math.max(24, dims.height - sh - 24)),
        width: sw,
        height: sh,
        zIndex: 30,
        createdAt,
      },
    ];
  }

  return page;
}

export function instantiatePresetNotebook(
  preset: NotebookPreset,
  options?: {
    title?: string;
    theme?: PageTheme;
    customBgColor?: string;
    folderId?: string | null;
    coverId?: NotebookCoverId;
    pageSizeId?: PageSizeId;
    orientation?: PageOrientation;
  }
): Notebook {
  const now = Date.now();
  const uid = `${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const dims = getDimensionsForPreset(
    options?.pageSizeId ?? preset.pageSizeId,
    options?.orientation ?? preset.orientation
  );
  const resolvedTheme = options?.theme ?? preset.defaultTheme;

  const pages: NotePage[] = preset.pages.map((spec, idx) =>
    buildPageFromPresetSpec(
      spec,
      dims,
      resolvedTheme,
      options?.customBgColor,
      `${uid}-${idx + 1}`,
      now + idx
    )
  );

  return {
    id: `nb-${uid}`,
    title: options?.title?.trim() || preset.title,
    createdAt: now,
    updatedAt: now,
    defaultTemplate: preset.defaultTemplate,
    defaultTheme: resolvedTheme,
    defaultCustomBgColor: resolvedTheme === 'custom' ? options?.customBgColor : undefined,
    defaultPageWidth: dims.width,
    defaultPageHeight: dims.height,
    coverId: options?.coverId ?? preset.coverId,
    folderId: options?.folderId ?? null,
    pages,
  };
}

export function insertTemplatePageIntoNotebook(
  notebook: Notebook,
  template: PageTemplate,
  options?: {
    placement?: PageInsertPlacement;
    anchorPageId?: string;
    themeOverride?: PageTheme;
    customBgColorOverride?: string;
    label?: string;
  }
): InsertPagesResult {
  const placement = options?.placement ?? 'after-current';
  const insertIndex = resolveInsertIndex(notebook.pages, placement, options?.anchorPageId);
  const { width, height, theme, customBgColor, refPage } = resolvePageInsertGeometry(
    notebook,
    options?.anchorPageId,
    options?.themeOverride,
    options?.customBgColorOverride
  );
  const meta = getTemplateMeta(template);
  const inheritRefStyle = Boolean(refPage && refPage.template === template);

  const newPage: NotePage = {
    id: `page-${makeUniqueToken(1)}`,
    width,
    height,
    template,
    theme,
    customBgColor,
    lineSpacingPx: inheritRefStyle
      ? refPage?.lineSpacingPx ?? meta.defaultSpacingPx
      : meta.defaultSpacingPx,
    marginLeftPx: inheritRefStyle
      ? refPage?.marginLeftPx ?? meta.defaultMarginPx
      : meta.defaultMarginPx,
    strokes: [],
    images: [],
    label: options?.label,
  };

  const nextPages = [...notebook.pages];
  nextPages.splice(insertIndex, 0, newPage);

  return {
    notebook: {
      ...notebook,
      pages: nextPages,
      updatedAt: Date.now(),
    },
    insertedPages: [newPage],
    insertIndex,
  };
}

export function insertPresetSpreadIntoNotebook(
  notebook: Notebook,
  preset: NotebookPreset,
  options?: {
    placement?: PageInsertPlacement;
    anchorPageId?: string;
    themeOverride?: PageTheme;
    customBgColorOverride?: string;
    pageIndices?: number[];
  }
): InsertPagesResult {
  const placement = options?.placement ?? 'after-current';
  const insertIndex = resolveInsertIndex(notebook.pages, placement, options?.anchorPageId);
  const { width, height, theme, customBgColor } = resolvePageInsertGeometry(
    notebook,
    options?.anchorPageId,
    options?.themeOverride,
    options?.customBgColorOverride
  );
  const now = Date.now();
  const baseUid = `${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const specs =
    options?.pageIndices && options.pageIndices.length > 0
      ? options.pageIndices
          .map((i) => preset.pages[i])
          .filter((spec): spec is NotebookPresetPageSpec => Boolean(spec))
      : preset.pages;

  const insertedPages: NotePage[] = specs.map((spec, idx) =>
    buildPageFromPresetSpec(
      spec,
      { width, height },
      theme,
      customBgColor,
      `${baseUid}-${idx + 1}`,
      now + idx
    )
  );

  const nextPages = [...notebook.pages];
  nextPages.splice(insertIndex, 0, ...insertedPages);

  return {
    notebook: {
      ...notebook,
      pages: nextPages,
      updatedAt: now,
    },
    insertedPages,
    insertIndex,
  };
}
