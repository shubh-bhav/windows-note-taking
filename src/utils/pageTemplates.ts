import { NotePage, PageTemplate } from '../types/notebook';
import { getCornellLayout } from './pageSizes';

export interface PageTemplateMeta {
  id: PageTemplate;
  label: string;
  shortLabel: string;
  defaultSpacingPx: number;
  defaultMarginPx: number;
  supportsSpacing: boolean;
  supportsMargin: boolean;
}

export const PAGE_TEMPLATE_META: PageTemplateMeta[] = [
  {
    id: 'blank',
    label: 'Blank Page',
    shortLabel: 'Blank',
    defaultSpacingPx: 32,
    defaultMarginPx: 0,
    supportsSpacing: false,
    supportsMargin: false,
  },
  {
    id: 'ruled',
    label: 'Ruled Lines',
    shortLabel: 'Ruled',
    defaultSpacingPx: 32,
    defaultMarginPx: 76,
    supportsSpacing: true,
    supportsMargin: true,
  },
  {
    id: 'grid',
    label: 'Square Grid',
    shortLabel: 'Grid',
    defaultSpacingPx: 28,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: true,
  },
  {
    id: 'dotted',
    label: 'Dotted Grid',
    shortLabel: 'Dots',
    defaultSpacingPx: 26,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
  {
    id: 'cornell',
    label: 'Cornell Notes',
    shortLabel: 'Cornell',
    defaultSpacingPx: 30,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
  {
    id: 'planner',
    label: 'Daily Planner',
    shortLabel: 'Daily',
    defaultSpacingPx: 28,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
  {
    id: 'weekly',
    label: 'Weekly Spread',
    shortLabel: 'Weekly',
    defaultSpacingPx: 26,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
  {
    id: 'journal',
    label: 'Daily Journal',
    shortLabel: 'Journal',
    defaultSpacingPx: 28,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
  {
    id: 'journal-planner',
    label: 'Time-Block & Habits',
    shortLabel: 'Time-Blk',
    defaultSpacingPx: 26,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
  {
    id: 'diary',
    label: 'Classic Dated Diary',
    shortLabel: 'Diary',
    defaultSpacingPx: 30,
    defaultMarginPx: 72,
    supportsSpacing: true,
    supportsMargin: true,
  },
  {
    id: 'mindfulness',
    label: 'Mindfulness Check-In',
    shortLabel: 'Mindful',
    defaultSpacingPx: 28,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
  {
    id: 'habit',
    label: 'Habit Tracker',
    shortLabel: 'Habits',
    defaultSpacingPx: 26,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
  {
    id: 'meeting',
    label: 'Meeting Notes',
    shortLabel: 'Meeting',
    defaultSpacingPx: 28,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
  {
    id: 'engineering',
    label: 'Engineering Grid',
    shortLabel: 'Eng Grid',
    defaultSpacingPx: 20,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
  {
    id: 'study',
    label: 'Study Recall',
    shortLabel: 'Study',
    defaultSpacingPx: 28,
    defaultMarginPx: 0,
    supportsSpacing: true,
    supportsMargin: false,
  },
];

export function getTemplateMeta(template: PageTemplate): PageTemplateMeta {
  return PAGE_TEMPLATE_META.find((t) => t.id === template) ?? PAGE_TEMPLATE_META[0];
}

export function clampSpacingPx(value: number): number {
  if (!Number.isFinite(value)) return 30;
  return Math.min(52, Math.max(16, Math.round(value)));
}

export function clampMarginPx(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(140, Math.max(0, Math.round(value)));
}

export function resolvePageSpacingPx(page: Pick<NotePage, 'template' | 'lineSpacingPx'>): number {
  const meta = getTemplateMeta(page.template);
  return clampSpacingPx(page.lineSpacingPx ?? meta.defaultSpacingPx);
}

export function resolvePageMarginPx(page: Pick<NotePage, 'template' | 'marginLeftPx'>): number {
  const meta = getTemplateMeta(page.template);
  return clampMarginPx(page.marginLeftPx ?? meta.defaultMarginPx);
}

export function getEngineeringLayout(
  width: number,
  height: number,
  spacingPx = 20
): {
  headerY: number;
  minorStep: number;
  majorStep: number;
  frameInset: number;
} {
  const minorStep = clampSpacingPx(spacingPx);
  const majorStep = minorStep * 5;
  const frameInset = 28;
  const headerY = Math.min(88, Math.max(54, Math.round(height * 0.08)));
  return {
    headerY,
    minorStep,
    majorStep,
    frameInset: Math.min(frameInset, Math.round(width * 0.05)),
  };
}

export function getPlannerLayout(
  width: number,
  height: number,
  spacingPx = 28
): {
  headerY: number;
  splitX: number;
  prioritiesBottomY: number;
  lineStep: number;
  pad: number;
  scheduleHours: string[];
} {
  const pad = 28;
  const headerY = Math.min(92, Math.max(60, Math.round(height * 0.09)));
  const splitX = Math.round(width * 0.54);
  const prioritiesBottomY = Math.round(headerY + Math.max(150, (height - headerY) * 0.28));
  const lineStep = clampSpacingPx(spacingPx);
  const scheduleHours = [
    '08:00',
    '09:00',
    '10:00',
    '11:00',
    '12:00',
    '13:00',
    '14:00',
    '15:00',
    '16:00',
    '17:00',
    '18:00',
    '19:00',
    '20:00',
  ];
  return {
    headerY,
    splitX,
    prioritiesBottomY,
    lineStep,
    pad,
    scheduleHours,
  };
}

export interface WeeklyCellBox {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getWeeklyLayout(
  width: number,
  height: number,
  spacingPx = 26
): {
  pad: number;
  headerY: number;
  lineStep: number;
  cols: number;
  rows: number;
  cells: WeeklyCellBox[];
} {
  const pad = 28;
  const headerY = Math.min(88, Math.max(56, Math.round(height * 0.085)));
  const lineStep = clampSpacingPx(spacingPx);
  const isLandscape = width >= height;
  const cols = isLandscape ? 4 : 2;
  const rows = isLandscape ? 2 : 4;
  const gapX = 14;
  const gapY = 14;
  const contentTop = headerY + 14;
  const availW = Math.max(120, width - pad * 2);
  const availH = Math.max(160, height - contentTop - pad);
  const cellW = (availW - gapX * (cols - 1)) / cols;
  const cellH = (availH - gapY * (rows - 1)) / rows;
  const labels = [
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
    'FRIDAY',
    'SATURDAY',
    'SUNDAY',
    'WEEKLY FOCUS',
  ];
  const cells: WeeklyCellBox[] = labels.map((label, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      label,
      x: pad + col * (cellW + gapX),
      y: contentTop + row * (cellH + gapY),
      w: cellW,
      h: cellH,
    };
  });
  return {
    pad,
    headerY,
    lineStep,
    cols,
    rows,
    cells,
  };
}

export function getJournalLayout(
  width: number,
  height: number,
  spacingPx = 28
): {
  pad: number;
  headerY: number;
  splitX: number;
  promptBottomY: number;
  reflectionTopY: number;
  reflectionBottomY: number;
  eveningTopY: number;
  lineStep: number;
} {
  const pad = 32;
  const headerY = Math.min(90, Math.max(58, Math.round(height * 0.085)));
  const lineStep = clampSpacingPx(spacingPx);
  const usableH = Math.max(240, height - headerY - pad);
  const splitX = Math.round(width * 0.5);
  const promptBottomY = Math.round(headerY + Math.max(124, usableH * 0.24));
  const reflectionTopY = promptBottomY + 16;
  const eveningH = Math.max(110, Math.round(usableH * 0.18));
  const reflectionBottomY = Math.max(reflectionTopY + 110, height - pad - eveningH - 16);
  const eveningTopY = reflectionBottomY + 16;
  return {
    pad,
    headerY,
    splitX,
    promptBottomY,
    reflectionTopY,
    reflectionBottomY,
    eveningTopY,
    lineStep,
  };
}

export function getHabitLayout(
  width: number,
  height: number,
  spacingPx = 26
): {
  pad: number;
  headerY: number;
  days: number;
  habitColW: number;
  dayColW: number;
  gridTopY: number;
  rowCount: number;
  rowH: number;
  gridBottomY: number;
  notesTopY: number;
  notesSplitX: number;
  lineStep: number;
} {
  const pad = 28;
  const headerY = Math.min(86, Math.max(56, Math.round(height * 0.082)));
  const lineStep = clampSpacingPx(spacingPx);
  const days = 31;
  const innerW = Math.max(240, width - pad * 2);
  const habitColW = Math.round(Math.max(130, Math.min(230, innerW * 0.26)));
  const dayColW = (innerW - habitColW) / days;
  const gridTopY = headerY + 34;
  const rowCount = 10;
  const usableH = Math.max(260, height - gridTopY - pad);
  const rowH = Math.round(Math.max(24, Math.min(38, (usableH * 0.54) / rowCount)));
  const gridBottomY = gridTopY + rowCount * rowH;
  const notesTopY = gridBottomY + 20;
  const notesSplitX = Math.round(pad + innerW * 0.42);
  return {
    pad,
    headerY,
    days,
    habitColW,
    dayColW,
    gridTopY,
    rowCount,
    rowH,
    gridBottomY,
    notesTopY,
    notesSplitX,
    lineStep,
  };
}

export function getMeetingLayout(
  width: number,
  height: number,
  spacingPx = 28
): {
  pad: number;
  headerY: number;
  metaBottomY: number;
  agendaBottomY: number;
  notesTopY: number;
  actionsTopY: number;
  ownerColX: number;
  dueColX: number;
  lineStep: number;
} {
  const pad = 28;
  const headerY = Math.min(92, Math.max(58, Math.round(height * 0.086)));
  const lineStep = clampSpacingPx(spacingPx);
  const metaBottomY = headerY + 42;
  const usableH = Math.max(260, height - metaBottomY - pad);
  const agendaBottomY = Math.round(metaBottomY + Math.max(96, usableH * 0.19));
  const notesTopY = agendaBottomY + 14;
  const actionsH = Math.max(152, Math.round(usableH * 0.27));
  const actionsTopY = Math.max(notesTopY + 110, height - pad - actionsH);
  const innerW = Math.max(220, width - pad * 2);
  const ownerColX = Math.round(pad + innerW * 0.64);
  const dueColX = Math.round(pad + innerW * 0.84);
  return {
    pad,
    headerY,
    metaBottomY,
    agendaBottomY,
    notesTopY,
    actionsTopY,
    ownerColX,
    dueColX,
    lineStep,
  };
}

export function getStudyLayout(
  width: number,
  height: number,
  spacingPx = 28
): {
  headerY: number;
  cueX: number;
  summaryY: number;
  lineStep: number;
} {
  const cornell = getCornellLayout(width, height);
  return {
    headerY: cornell.headerY,
    cueX: Math.round(width * 0.36),
    summaryY: Math.max(cornell.headerY + 110, Math.round(height - Math.min(130, height * 0.14))),
    lineStep: clampSpacingPx(spacingPx),
  };
}

export function getJournalPlannerLayout(
  width: number,
  height: number,
  spacingPx = 26
): {
  pad: number;
  headerY: number;
  highlightBottomY: number;
  splitX: number;
  prioritiesBottomY: number;
  habitsBottomY: number;
  lineStep: number;
  scheduleHours: string[];
} {
  const pad = 28;
  const headerY = Math.min(88, Math.max(56, Math.round(height * 0.08)));
  const highlightBottomY = headerY + 46;
  const splitX = Math.round(width * 0.52);
  const bodyTop = highlightBottomY + 14;
  const usableBodyH = Math.max(240, height - pad - bodyTop);
  const prioritiesBottomY = Math.round(bodyTop + usableBodyH * 0.25);
  const habitsBottomY = Math.round(prioritiesBottomY + usableBodyH * 0.3);
  const lineStep = clampSpacingPx(spacingPx);
  const scheduleHours = [
    '06:00',
    '07:00',
    '08:00',
    '09:00',
    '10:00',
    '11:00',
    '12:00',
    '13:00',
    '14:00',
    '15:00',
    '16:00',
    '17:00',
    '18:00',
    '19:00',
    '20:00',
    '21:00',
  ];
  return {
    pad,
    headerY,
    highlightBottomY,
    splitX,
    prioritiesBottomY,
    habitsBottomY,
    lineStep,
    scheduleHours,
  };
}

export function getDiaryLayout(
  width: number,
  height: number,
  spacingPx = 30
): {
  pad: number;
  headerY: number;
  metaBottomY: number;
  footerTopY: number;
  lineStep: number;
} {
  const pad = 34;
  const headerY = Math.min(92, Math.max(60, Math.round(height * 0.086)));
  const metaBottomY = headerY + 34;
  const footerTopY = Math.max(metaBottomY + 180, height - pad - 68);
  return {
    pad,
    headerY,
    metaBottomY,
    footerTopY,
    lineStep: clampSpacingPx(spacingPx),
  };
}

export function getMindfulnessLayout(
  width: number,
  height: number,
  spacingPx = 28
): {
  pad: number;
  headerY: number;
  splitX: number;
  cardsBottomY: number;
  dumpTopY: number;
  dumpBottomY: number;
  reframeTopY: number;
  lineStep: number;
} {
  const pad = 30;
  const headerY = Math.min(90, Math.max(58, Math.round(height * 0.084)));
  const splitX = Math.round(width * 0.5);
  const usableH = Math.max(260, height - pad - headerY);
  const cardsBottomY = Math.round(headerY + Math.max(120, usableH * 0.24));
  const dumpTopY = cardsBottomY + 16;
  const reframeH = Math.max(128, Math.round(usableH * 0.24));
  const dumpBottomY = Math.max(dumpTopY + 140, height - pad - reframeH - 16);
  const reframeTopY = dumpBottomY + 16;
  return {
    pad,
    headerY,
    splitX,
    cardsBottomY,
    dumpTopY,
    dumpBottomY,
    reframeTopY,
    lineStep: clampSpacingPx(spacingPx),
  };
}

export interface PageSpreadGroup {
  spreadIndex: number;
  pages: Array<{ page: NotePage; pageIndex: number }>;
}

export function pairPagesIntoSpreads(pages: NotePage[]): PageSpreadGroup[] {
  const spreads: PageSpreadGroup[] = [];
  for (let i = 0; i < pages.length; i += 2) {
    const pair: Array<{ page: NotePage; pageIndex: number }> = [{ page: pages[i], pageIndex: i }];
    if (i + 1 < pages.length) {
      pair.push({ page: pages[i + 1], pageIndex: i + 1 });
    }
    spreads.push({
      spreadIndex: spreads.length,
      pages: pair,
    });
  }
  return spreads;
}

export function formatPomodoroClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
