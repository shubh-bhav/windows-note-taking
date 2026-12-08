import {
  NotePage,
  Notebook,
  NotebookCoverId,
  RulerState,
  ShapeKind,
  Stroke,
  StrokePoint,
} from '../types/notebook';
import { isNotebookTrashed } from './bookshelf';

export const MAX_OPEN_TABS = 8;

export function normalizeOpenTabIds(tabIds: string[], notebooks: Notebook[]): string[] {
  const validSet = new Set(
    notebooks.filter((nb) => !isNotebookTrashed(nb)).map((nb) => nb.id)
  );
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of tabIds) {
    if (!validSet.has(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
    if (result.length >= MAX_OPEN_TABS) break;
  }
  return result;
}

export function openTabInList(
  tabIds: string[],
  targetId: string,
  maxTabs = MAX_OPEN_TABS
): string[] {
  if (tabIds.includes(targetId)) {
    return tabIds;
  }
  const next = [...tabIds, targetId];
  if (next.length > maxTabs) {
    return next.slice(next.length - maxTabs);
  }
  return next;
}

export function closeTabInList(
  tabIds: string[],
  closingId: string,
  activeId: string | null
): { openTabIds: string[]; nextActiveId: string | null } {
  const idx = tabIds.indexOf(closingId);
  const openTabIds = tabIds.filter((id) => id !== closingId);
  if (openTabIds.length === 0) {
    return { openTabIds: [], nextActiveId: null };
  }
  if (activeId !== closingId) {
    return {
      openTabIds,
      nextActiveId: activeId && openTabIds.includes(activeId) ? activeId : openTabIds[0],
    };
  }
  const neighborIdx = Math.min(Math.max(0, idx), openTabIds.length - 1);
  return {
    openTabIds,
    nextActiveId: openTabIds[neighborIdx],
  };
}

export interface BookmarkedPageItem {
  notebookId: string;
  notebookTitle: string;
  coverId?: NotebookCoverId;
  pageId: string;
  pageNumber: number;
  pageLabel: string;
  updatedAt: number;
}

export function collectAllBookmarkedPages(notebooks: Notebook[]): BookmarkedPageItem[] {
  const items: BookmarkedPageItem[] = [];
  const sortedNotebooks = [...notebooks]
    .filter((nb) => !isNotebookTrashed(nb))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  for (const nb of sortedNotebooks) {
    nb.pages.forEach((page, index) => {
      if (!page.bookmarked) return;
      items.push({
        notebookId: nb.id,
        notebookTitle: nb.title,
        coverId: nb.coverId,
        pageId: page.id,
        pageNumber: index + 1,
        pageLabel: page.label?.trim() || `Page ${index + 1}`,
        updatedAt: nb.updatedAt,
      });
    });
  }
  return items;
}

export type GlobalSearchHitKind = 'notebook' | 'page' | 'bookmark' | 'text' | 'sticky';

export interface GlobalSearchResult {
  id: string;
  kind: GlobalSearchHitKind;
  notebookId: string;
  notebookTitle: string;
  pageId?: string;
  pageNumber?: number;
  title: string;
  snippet: string;
  score: number;
}

function buildExcerpt(text: string, query: string, maxLen = 84): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  const idx = lower.indexOf(query);
  if (idx === -1 || clean.length <= maxLen) {
    return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
  }
  const start = Math.max(0, idx - 22);
  const end = Math.min(clean.length, start + maxLen);
  const slice = clean.slice(start, end);
  return `${start > 0 ? '…' : ''}${slice}${end < clean.length ? '…' : ''}`;
}

export function buildGlobalSearchResults(
  notebooks: Notebook[],
  rawQuery: string,
  limit = 40
): GlobalSearchResult[] {
  const query = rawQuery.trim().toLowerCase();
  const activeNotebooks = notebooks.filter((nb) => !isNotebookTrashed(nb));

  if (!query) {
    const defaults: GlobalSearchResult[] = [];
    const sorted = [...activeNotebooks].sort((a, b) => b.updatedAt - a.updatedAt);
    for (const nb of sorted.slice(0, 6)) {
      defaults.push({
        id: `nb-${nb.id}`,
        kind: 'notebook',
        notebookId: nb.id,
        notebookTitle: nb.title,
        title: nb.title,
        snippet: `${nb.pages.length} ${nb.pages.length === 1 ? 'page' : 'pages'}`,
        score: 50,
      });
    }
    for (const bm of collectAllBookmarkedPages(activeNotebooks).slice(0, 6)) {
      defaults.push({
        id: `bm-${bm.notebookId}-${bm.pageId}`,
        kind: 'bookmark',
        notebookId: bm.notebookId,
        notebookTitle: bm.notebookTitle,
        pageId: bm.pageId,
        pageNumber: bm.pageNumber,
        title: bm.pageLabel,
        snippet: `${bm.notebookTitle} · Page ${bm.pageNumber}`,
        score: 40,
      });
    }
    return defaults.slice(0, limit);
  }

  const hits: GlobalSearchResult[] = [];
  for (const nb of activeNotebooks) {
    const titleLower = nb.title.toLowerCase();
    if (titleLower.includes(query)) {
      const score = titleLower === query ? 120 : titleLower.startsWith(query) ? 100 : 80;
      hits.push({
        id: `nb-${nb.id}`,
        kind: 'notebook',
        notebookId: nb.id,
        notebookTitle: nb.title,
        title: nb.title,
        snippet: `${nb.pages.length} ${nb.pages.length === 1 ? 'page' : 'pages'}`,
        score,
      });
    }

    nb.pages.forEach((page, idx) => {
      const pageNum = idx + 1;
      const label = page.label?.trim() || '';
      if (label && label.toLowerCase().includes(query)) {
        hits.push({
          id: `pg-${nb.id}-${page.id}`,
          kind: page.bookmarked ? 'bookmark' : 'page',
          notebookId: nb.id,
          notebookTitle: nb.title,
          pageId: page.id,
          pageNumber: pageNum,
          title: label,
          snippet: `${nb.title} · Page ${pageNum}`,
          score: label.toLowerCase().startsWith(query) ? 72 : 62,
        });
      }

      if (page.stickyNotes) {
        for (const sticky of page.stickyNotes) {
          if (sticky.content.toLowerCase().includes(query)) {
            hits.push({
              id: `st-${nb.id}-${page.id}-${sticky.id}`,
              kind: 'sticky',
              notebookId: nb.id,
              notebookTitle: nb.title,
              pageId: page.id,
              pageNumber: pageNum,
              title: buildExcerpt(sticky.content, query, 54),
              snippet: `Sticky Note · ${nb.title} · Page ${pageNum}`,
              score: 56,
            });
          }
        }
      }

      if (page.texts) {
        for (const txt of page.texts) {
          if (txt.content.toLowerCase().includes(query)) {
            hits.push({
              id: `tx-${nb.id}-${page.id}-${txt.id}`,
              kind: 'text',
              notebookId: nb.id,
              notebookTitle: nb.title,
              pageId: page.id,
              pageNumber: pageNum,
              title: buildExcerpt(txt.content, query, 54),
              snippet: `Text Note · ${nb.title} · Page ${pageNum}`,
              score: 52,
            });
          }
        }
      }
    });
  }

  return hits
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.title.localeCompare(b.title)))
    .slice(0, limit);
}

export function normalizeAngleDeg(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a <= -180) a += 360;
  return a;
}

export function snapRulerAngle(deg: number, toleranceDeg = 3): number {
  const norm = normalizeAngleDeg(deg);
  const targets = [-180, -135, -90, -45, 0, 45, 90, 135, 180];
  for (const target of targets) {
    if (Math.abs(norm - target) <= toleranceDeg) {
      return target === -180 ? 180 : target;
    }
  }
  return Math.round(norm * 2) / 2;
}

export function projectPointToRulerEdge(
  pt: { x: number; y: number },
  ruler: RulerState,
  snapThresholdPx = 22
): { snapped: boolean; x: number; y: number; edge: 'top' | 'bottom' | null } {
  const rad = (ruler.angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const dx = pt.x - ruler.x;
  const dy = pt.y - ruler.y;

  // Transform into ruler local frame
  const u = dx * cos + dy * sin;
  const v = -dx * sin + dy * cos;

  const halfL = ruler.length / 2;
  const halfH = ruler.height / 2;

  if (Math.abs(u) > halfL + 16) {
    return { snapped: false, x: pt.x, y: pt.y, edge: null };
  }

  const distTop = Math.abs(v + halfH);
  const distBottom = Math.abs(v - halfH);

  let targetEdge: 'top' | 'bottom' | null = null;
  let targetV = v;

  if (distTop <= distBottom && distTop <= snapThresholdPx) {
    targetEdge = 'top';
    targetV = -halfH;
  } else if (distBottom < distTop && distBottom <= snapThresholdPx) {
    targetEdge = 'bottom';
    targetV = halfH;
  }

  if (!targetEdge) {
    return { snapped: false, x: pt.x, y: pt.y, edge: null };
  }

  const clampedU = Math.max(-halfL, Math.min(halfL, u));
  const worldX = ruler.x + clampedU * cos - targetV * sin;
  const worldY = ruler.y + clampedU * sin + targetV * cos;

  return {
    snapped: true,
    x: worldX,
    y: worldY,
    edge: targetEdge,
  };
}

export function buildShapePresetPoints(
  kind: ShapeKind,
  start: StrokePoint,
  end: StrokePoint
): StrokePoint[] {
  const p = Number.isFinite(start.pressure) && start.pressure > 0 ? start.pressure : 0.55;
  const pt = (x: number, y: number): StrokePoint => ({ x, y, pressure: p });

  const x1 = start.x;
  const y1 = start.y;
  const x2 = end.x;
  const y2 = end.y;
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = Math.max(4, (maxX - minX) / 2);
  const ry = Math.max(4, (maxY - minY) / 2);

  switch (kind) {
    case 'line':
      return [pt(x1, y1), pt(x2, y2)];
    case 'arrow': {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const angle = Math.atan2(dy, dx);
      const headLen = Math.min(28, Math.max(10, len * 0.2));
      const a1 = angle - Math.PI / 6;
      const a2 = angle + Math.PI / 6;
      return [
        pt(x1, y1),
        pt(x2, y2),
        pt(x2 - headLen * Math.cos(a1), y2 - headLen * Math.sin(a1)),
        pt(x2, y2),
        pt(x2 - headLen * Math.cos(a2), y2 - headLen * Math.sin(a2)),
      ];
    }
    case 'rectangle':
      return [pt(minX, minY), pt(maxX, minY), pt(maxX, maxY), pt(minX, maxY), pt(minX, minY)];
    case 'circle': {
      const steps = 48;
      const out: StrokePoint[] = [];
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        out.push(pt(cx + rx * Math.cos(theta), cy + ry * Math.sin(theta)));
      }
      return out;
    }
    case 'triangle':
      return [pt(cx, minY), pt(maxX, maxY), pt(minX, maxY), pt(cx, minY)];
    case 'diamond':
      return [pt(cx, minY), pt(maxX, cy), pt(cx, maxY), pt(minX, cy), pt(cx, minY)];
    case 'star': {
      const outerR = Math.max(8, Math.min(rx, ry));
      const innerR = outerR * 0.42;
      const out: StrokePoint[] = [];
      for (let i = 0; i <= 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const theta = -Math.PI / 2 + (i * Math.PI) / 5;
        out.push(pt(cx + r * Math.cos(theta), cy + r * Math.sin(theta)));
      }
      return out;
    }
    case 'axes': {
      const arrowSpan = Math.max(8, Math.min(14, Math.min(rx, ry) * 0.25));
      return [
        pt(minX, cy),
        pt(maxX, cy),
        pt(maxX - arrowSpan, cy - arrowSpan * 0.6),
        pt(maxX, cy),
        pt(maxX - arrowSpan, cy + arrowSpan * 0.6),
        pt(maxX, cy),
        pt(cx, cy),
        pt(cx, minY),
        pt(cx - arrowSpan * 0.6, minY + arrowSpan),
        pt(cx, minY),
        pt(cx + arrowSpan * 0.6, minY + arrowSpan),
        pt(cx, minY),
        pt(cx, maxY),
      ];
    }
  }
}

export type HistoryEntry =
  | {
      kind: 'page';
      notebookId: string;
      pageId: string;
      beforePage: NotePage;
      afterPage: NotePage;
    }
  | {
      kind: 'notebook';
      notebookId: string;
      before: Notebook;
      after: Notebook;
    };

export interface HistoryState {
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
}

export function createPageHistoryEntry(
  notebookId: string,
  beforePage: NotePage,
  afterPage: NotePage
): HistoryEntry {
  return {
    kind: 'page',
    notebookId,
    pageId: beforePage.id,
    beforePage,
    afterPage,
  };
}

export function pushHistoryEntry(
  state: HistoryState,
  entry: HistoryEntry,
  maxEntries = 50
): HistoryState {
  const undoStack = [...state.undoStack, entry];
  if (undoStack.length > maxEntries) {
    undoStack.splice(0, undoStack.length - maxEntries);
  }
  return {
    undoStack,
    redoStack: [],
  };
}

export function applyUndoEntry(
  notebooks: Notebook[],
  state: HistoryState
): { notebooks: Notebook[]; state: HistoryState; targetNotebookId: string; targetPageId?: string } | null {
  if (state.undoStack.length === 0) return null;
  const entry = state.undoStack[state.undoStack.length - 1];
  const nextUndo = state.undoStack.slice(0, -1);
  const nextRedo = [...state.redoStack, entry];

  if (entry.kind === 'notebook') {
    const nextNotebooks = notebooks.map((nb) => (nb.id === entry.notebookId ? entry.before : nb));
    return {
      notebooks: nextNotebooks,
      state: { undoStack: nextUndo, redoStack: nextRedo },
      targetNotebookId: entry.notebookId,
    };
  }

  const nextNotebooks = notebooks.map((nb) => {
    if (nb.id !== entry.notebookId) return nb;
    return {
      ...nb,
      updatedAt: Date.now(),
      pages: nb.pages.map((p) => (p.id === entry.pageId ? entry.beforePage : p)),
    };
  });
  return {
    notebooks: nextNotebooks,
    state: { undoStack: nextUndo, redoStack: nextRedo },
    targetNotebookId: entry.notebookId,
    targetPageId: entry.pageId,
  };
}

export function applyRedoEntry(
  notebooks: Notebook[],
  state: HistoryState
): { notebooks: Notebook[]; state: HistoryState; targetNotebookId: string; targetPageId?: string } | null {
  if (state.redoStack.length === 0) return null;
  const entry = state.redoStack[state.redoStack.length - 1];
  const nextRedo = state.redoStack.slice(0, -1);
  const nextUndo = [...state.undoStack, entry];

  if (entry.kind === 'notebook') {
    const nextNotebooks = notebooks.map((nb) => (nb.id === entry.notebookId ? entry.after : nb));
    return {
      notebooks: nextNotebooks,
      state: { undoStack: nextUndo, redoStack: nextRedo },
      targetNotebookId: entry.notebookId,
    };
  }

  const nextNotebooks = notebooks.map((nb) => {
    if (nb.id !== entry.notebookId) return nb;
    return {
      ...nb,
      updatedAt: Date.now(),
      pages: nb.pages.map((p) => (p.id === entry.pageId ? entry.afterPage : p)),
    };
  });
  return {
    notebooks: nextNotebooks,
    state: { undoStack: nextUndo, redoStack: nextRedo },
    targetNotebookId: entry.notebookId,
    targetPageId: entry.pageId,
  };
}

export interface StrokeBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function computeStrokeBBox(stroke: Stroke): StrokeBBox {
  if (stroke.points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of stroke.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const pad = Math.max(4, stroke.widthMm * 2.8);
  return {
    minX: minX - pad,
    minY: minY - pad,
    maxX: maxX + pad,
    maxY: maxY + pad,
  };
}

export function buildPageStrokeBBoxMap(strokes: Stroke[]): Map<string, StrokeBBox> {
  const map = new Map<string, StrokeBBox>();
  for (const s of strokes) {
    map.set(s.id, computeStrokeBBox(s));
  }
  return map;
}

export function rectsIntersect(a: StrokeBBox, b: StrokeBBox): boolean {
  return !(a.maxX < b.minX || a.minX > b.maxX || a.maxY < b.minY || a.minY > b.maxY);
}

export function queryStrokesInRect(
  strokes: Stroke[],
  bboxMap: Map<string, StrokeBBox>,
  rect: { x: number; y: number; width: number; height: number },
  padding = 6
): Stroke[] {
  const queryBox: StrokeBBox = {
    minX: rect.x - padding,
    minY: rect.y - padding,
    maxX: rect.x + rect.width + padding,
    maxY: rect.y + rect.height + padding,
  };
  const candidates: Stroke[] = [];
  for (const stroke of strokes) {
    const box = bboxMap.get(stroke.id) ?? computeStrokeBBox(stroke);
    if (rectsIntersect(box, queryBox)) {
      candidates.push(stroke);
    }
  }
  return candidates;
}
