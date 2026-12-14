import { clamp } from '../engine/inkEngine';
import { NotePage, Notebook } from '../types/notebook';

export const DEFAULT_SPLIT_RATIO = 0.48;
export const MIN_SPLIT_RATIO = 0.28;
export const MAX_SPLIT_RATIO = 0.72;

export function clampSplitRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return DEFAULT_SPLIT_RATIO;
  return Number(clamp(ratio, MIN_SPLIT_RATIO, MAX_SPLIT_RATIO).toFixed(3));
}

export function isPdfNotebook(notebook: Notebook): boolean {
  return notebook.pages.some((p) => Boolean(p.pdfRef));
}

/**
 * Picks the smartest default notebook & page to open inside the Split Reference Pane:
 * 1. Prefer another open tab (prioritizing PDF notebooks so reading+notes works in 1 click).
 * 2. Otherwise prefer another non-trashed notebook (PDFs first).
 * 3. Otherwise fall back to the active notebook itself (handy for referencing another page).
 */
export function resolveDefaultReferenceTarget(
  notebooks: Notebook[],
  openTabIds: string[],
  activeNotebookId: string,
  activePageId: string
): { notebookId: string; pageId: string } {
  const nonTrashed = notebooks.filter((n) => !n.trashedAt);
  const openSet = new Set(openTabIds);

  const otherOpen = nonTrashed.filter(
    (n) => n.id !== activeNotebookId && openSet.has(n.id)
  );
  const preferredOpen =
    otherOpen.find((n) => isPdfNotebook(n)) ?? otherOpen[0];
  if (preferredOpen) {
    return {
      notebookId: preferredOpen.id,
      pageId: preferredOpen.pages[0]?.id ?? '',
    };
  }

  const otherAny = nonTrashed.filter((n) => n.id !== activeNotebookId);
  const preferredOther =
    otherAny.find((n) => isPdfNotebook(n)) ?? otherAny[0];
  if (preferredOther) {
    return {
      notebookId: preferredOther.id,
      pageId: preferredOther.pages[0]?.id ?? '',
    };
  }

  const activeNb = nonTrashed.find((n) => n.id === activeNotebookId) ?? nonTrashed[0];
  if (!activeNb) {
    return { notebookId: activeNotebookId, pageId: activePageId };
  }
  const fallbackOtherPage =
    activeNb.pages.find((p) => p.id !== activePageId) ?? activeNb.pages[0];
  return {
    notebookId: activeNb.id,
    pageId: fallbackOtherPage?.id ?? activePageId,
  };
}

export function resolveSplitTargetNotebookAndPage(
  notebooks: Notebook[],
  refNotebookId: string,
  refPageId: string,
  fallbackNotebookId: string,
  fallbackPageId: string
): { notebook: Notebook | undefined; page: NotePage | undefined; pageIndex: number } {
  const nonTrashed = notebooks.filter((n) => !n.trashedAt);
  const notebook =
    nonTrashed.find((n) => n.id === refNotebookId) ??
    nonTrashed.find((n) => n.id === fallbackNotebookId) ??
    nonTrashed[0];
  if (!notebook || notebook.pages.length === 0) {
    return { notebook, page: undefined, pageIndex: 0 };
  }

  const idx = notebook.pages.findIndex((p) => p.id === refPageId);
  if (idx >= 0) {
    return { notebook, page: notebook.pages[idx], pageIndex: idx };
  }

  const fbIdx = notebook.pages.findIndex((p) => p.id === fallbackPageId);
  const resolvedIdx = fbIdx >= 0 ? fbIdx : 0;
  return {
    notebook,
    page: notebook.pages[resolvedIdx],
    pageIndex: resolvedIdx,
  };
}

export function computeSplitClipInsertBounds(
  logicalWidth: number,
  logicalHeight: number,
  targetPageWidth: number,
  targetPageHeight: number,
  targetPoint?: { x: number; y: number } | null,
  maxDisplayWidth = 420
): { x: number; y: number; width: number; height: number } {
  const safeW = Math.max(24, logicalWidth);
  const safeH = Math.max(24, logicalHeight);
  const scale = safeW > maxDisplayWidth ? maxDisplayWidth / safeW : 1;
  const width = Math.max(36, Math.round(safeW * scale));
  const height = Math.max(36, Math.round(safeH * scale));

  const maxX = Math.max(16, targetPageWidth - width - 16);
  const maxY = Math.max(16, targetPageHeight - height - 16);

  const rawX = targetPoint
    ? targetPoint.x - width * 0.5
    : Math.round((targetPageWidth - width) * 0.5);
  const rawY = targetPoint ? targetPoint.y - height * 0.5 : 120;

  return {
    x: Math.round(clamp(rawX, 16, maxX)),
    y: Math.round(clamp(rawY, 16, maxY)),
    width,
    height,
  };
}
