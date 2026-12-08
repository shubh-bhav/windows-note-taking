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
    shortLabel: 'Planner',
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
