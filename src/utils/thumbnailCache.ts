import { drawStrokeOnCanvas } from '../engine/inkEngine';
import { NotePage, Stroke } from '../types/notebook';

export type SidebarViewMode = 'preview' | 'compact';
export type GridOverviewFilter = 'all' | 'titled' | 'bookmarked' | 'pdf';

export const THUMBNAIL_WIDTH_CSS = 148;
const MAX_THUMBNAIL_CACHE_ENTRIES = 80;

const strokesDigestCache = new WeakMap<Stroke[], string>();

/**
 * Computes an exact, O(1)-cached digest of a page's strokes array.
 * Because page.strokes is treated immutably, unchanged pages skip traversal completely.
 */
export function getStrokesDigest(strokes: Stroke[]): string {
  const cached = strokesDigestCache.get(strokes);
  if (cached !== undefined) return cached;

  let hash = 2166136261;
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    const token = `${s.id}:${s.color}:${s.widthMm}:${s.opacity}:${s.points.length}:${s.fillColor ?? ''}:${s.fillOpacity ?? ''}:${s.strokeStyle ?? ''}:${s.locked ? 1 : 0}`;
    for (let j = 0; j < token.length; j++) {
      hash ^= token.charCodeAt(j);
      hash = Math.imul(hash, 16777619);
    }
  }
  const digest = `${strokes.length}:${(hash >>> 0).toString(36)}`;
  strokesDigestCache.set(strokes, digest);
  return digest;
}

export function buildPageThumbnailSignature(page: NotePage): string {
  return `${page.id}|${Math.round(page.width)}x${Math.round(page.height)}|${getStrokesDigest(page.strokes)}`;
}

export interface ThumbnailCacheEntry {
  signature: string;
  url: string;
}

export class LruThumbnailCache {
  private readonly maxEntries: number;
  private readonly onEvict?: (url: string) => void;
  private readonly map = new Map<string, ThumbnailCacheEntry>();

  constructor(maxEntries = MAX_THUMBNAIL_CACHE_ENTRIES, onEvict?: (url: string) => void) {
    this.maxEntries = Math.max(1, maxEntries);
    this.onEvict = onEvict;
  }

  get size(): number {
    return this.map.size;
  }

  get(pageId: string, signature: string): string | null {
    const entry = this.map.get(pageId);
    if (!entry || entry.signature !== signature) return null;
    // Refresh recency
    this.map.delete(pageId);
    this.map.set(pageId, entry);
    return entry.url;
  }

  set(pageId: string, signature: string, url: string): void {
    const existing = this.map.get(pageId);
    if (existing) {
      if (existing.url !== url) {
        this.onEvict?.(existing.url);
      }
      this.map.delete(pageId);
    }
    this.map.set(pageId, { signature, url });

    while (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.map.get(oldestKey);
      this.map.delete(oldestKey);
      if (oldest) {
        this.onEvict?.(oldest.url);
      }
    }
  }

  delete(pageId: string): void {
    const existing = this.map.get(pageId);
    if (!existing) return;
    this.map.delete(pageId);
    this.onEvict?.(existing.url);
  }

  clear(): void {
    for (const entry of this.map.values()) {
      this.onEvict?.(entry.url);
    }
    this.map.clear();
  }
}

export interface IndexedOverviewPage {
  page: NotePage;
  index: number;
}

export function filterOverviewPages(
  pages: NotePage[],
  query: string,
  filter: GridOverviewFilter
): IndexedOverviewPage[] {
  const q = query.trim().toLowerCase();
  const result: IndexedOverviewPage[] = [];

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    if (filter === 'titled' && !(page.label && page.label.trim().length > 0)) continue;
    if (filter === 'bookmarked' && !page.bookmarked) continue;
    if (filter === 'pdf' && !page.pdfRef) continue;

    if (q.length > 0) {
      const pageNumStr = String(i + 1);
      const paddedNumStr = pageNumStr.padStart(2, '0');
      const fullLabel = `page ${pageNumStr}`;
      const title = (page.label ?? '').toLowerCase();
      const matches =
        title.includes(q) ||
        pageNumStr.includes(q) ||
        paddedNumStr.includes(q) ||
        fullLabel.includes(q);
      if (!matches) continue;
    }

    result.push({ page, index: i });
  }

  return result;
}

// ---------------------------------------------------------------------------
// Browser-side shared scratch-canvas idle queue (zero per-card <canvas> elements)
// ---------------------------------------------------------------------------

function revokeBlobUrl(url: string) {
  if (typeof URL !== 'undefined' && url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke errors
    }
  }
}

const sharedCache = new LruThumbnailCache(MAX_THUMBNAIL_CACHE_ENTRIES, revokeBlobUrl);

interface PendingRenderJob {
  page: NotePage;
  signature: string;
}

interface SubscriberEntry {
  page: NotePage;
  signature: string;
  onUpdate: (url: string | null) => void;
}

const pendingJobs = new Map<string, PendingRenderJob>();
const subscribers = new Map<symbol, { pageId: string; entry: SubscriberEntry }>();

let sharedScratchCanvas: HTMLCanvasElement | null = null;
let queuePaused = false;
let isRenderingOne = false;
let delayTimerId: number | null = null;
let idleHandleId: number | null = null;
let generationToken = 0;

function cancelScheduledDrain() {
  if (typeof window === 'undefined') return;
  if (delayTimerId !== null) {
    window.clearTimeout(delayTimerId);
    delayTimerId = null;
  }
  if (idleHandleId !== null) {
    const win = window as Window & { cancelIdleCallback?: (id: number) => void };
    if (typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleHandleId);
    } else {
      window.clearTimeout(idleHandleId);
    }
    idleHandleId = null;
  }
}

function getScratchCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!sharedScratchCanvas) {
    sharedScratchCanvas = document.createElement('canvas');
  }
  return sharedScratchCanvas;
}

function renderStrokesToUrl(page: NotePage): Promise<string | null> {
  if (page.strokes.length === 0) {
    return Promise.resolve('');
  }
  const canvas = getScratchCanvas();
  if (!canvas) return Promise.resolve(null);

  const dpr = typeof window !== 'undefined' ? Math.min(1.5, window.devicePixelRatio || 1) : 1;
  const thumbH = Math.max(1, Math.round((page.height / Math.max(1, page.width)) * THUMBNAIL_WIDTH_CSS));
  const pixelW = Math.max(1, Math.round(THUMBNAIL_WIDTH_CSS * dpr));
  const pixelH = Math.max(1, Math.round(thumbH * dpr));

  if (canvas.width !== pixelW) canvas.width = pixelW;
  if (canvas.height !== pixelH) canvas.height = pixelH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pixelW, pixelH);
  ctx.setTransform(pixelW / Math.max(1, page.width), 0, 0, pixelH / Math.max(1, page.height), 0, 0);

  for (let i = 0; i < page.strokes.length; i++) {
    const s = page.strokes[i];
    drawStrokeOnCanvas(ctx, s, false, s.tool === 'highlighter' ? 0.35 : s.opacity);
  }
  ctx.globalAlpha = 1;

  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          resolve(URL.createObjectURL(blob));
        } else {
          try {
            resolve(canvas.toDataURL('image/png'));
          } catch {
            resolve(null);
          }
        }
      }, 'image/png');
    } else {
      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    }
  });
}

function scheduleDrain(immediate = false) {
  if (typeof window === 'undefined') return;
  if (queuePaused || isRenderingOne || pendingJobs.size === 0) return;
  if (delayTimerId !== null || idleHandleId !== null) return;

  const enqueueStep = (useFrameYield: boolean) => {
    delayTimerId = null;
    if (queuePaused || isRenderingOne || pendingJobs.size === 0) return;
    if (useFrameYield && typeof window.requestAnimationFrame === 'function') {
      idleHandleId = window.setTimeout(() => {
        idleHandleId = null;
        void drainOne();
      }, 16);
      return;
    }
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleHandleId = win.requestIdleCallback(() => {
        idleHandleId = null;
        void drainOne();
      }, { timeout: 300 });
    } else {
      idleHandleId = window.setTimeout(() => {
        idleHandleId = null;
        void drainOne();
      }, 16);
    }
  };

  if (immediate) {
    enqueueStep(true);
  } else {
    delayTimerId = window.setTimeout(() => enqueueStep(false), 260);
  }
}

async function drainOne() {
  if (queuePaused || isRenderingOne || pendingJobs.size === 0) return;

  const firstKey = pendingJobs.keys().next().value;
  if (firstKey === undefined) return;
  const job = pendingJobs.get(firstKey);
  pendingJobs.delete(firstKey);
  if (!job) return;

  // Already cached while waiting?
  const existing = sharedCache.get(job.page.id, job.signature);
  if (existing !== null) {
    notifySubscribers(job.page.id, job.signature, existing);
    if (pendingJobs.size > 0 && !queuePaused) scheduleDrain(true);
    return;
  }

  isRenderingOne = true;
  const tokenAtStart = generationToken;
  try {
    const url = await renderStrokesToUrl(job.page);
    if (url !== null && tokenAtStart === generationToken && !queuePaused) {
      sharedCache.set(job.page.id, job.signature, url);
      notifySubscribers(job.page.id, job.signature, url);
    } else if (url && url.startsWith('blob:')) {
      // Discarded because queue paused or job superseded mid-flight
      revokeBlobUrl(url);
      if (queuePaused) {
        // Re-queue so it renders once idle resumes
        pendingJobs.set(job.page.id, job);
      }
    }
  } finally {
    isRenderingOne = false;
    if (pendingJobs.size > 0 && !queuePaused) {
      scheduleDrain(true);
    }
  }
}

function notifySubscribers(pageId: string, signature: string, url: string) {
  for (const sub of subscribers.values()) {
    if (sub.pageId === pageId && sub.entry.signature === signature) {
      sub.entry.onUpdate(url);
    }
  }
}

export function getCachedPageThumbnail(page: NotePage): string | null {
  if (page.strokes.length === 0) return '';
  const sig = buildPageThumbnailSignature(page);
  return sharedCache.get(page.id, sig);
}

export function setThumbnailQueuePaused(paused: boolean): void {
  if (queuePaused === paused) return;
  queuePaused = paused;
  if (paused) {
    generationToken += 1;
    cancelScheduledDrain();
  } else if (pendingJobs.size > 0) {
    scheduleDrain(false);
  }
}

export function subscribeThumbnailSnapshot(
  page: NotePage,
  isVisible: boolean,
  onUpdate: (url: string | null) => void
): () => void {
  const signature = buildPageThumbnailSignature(page);

  if (page.strokes.length === 0) {
    onUpdate('');
    return () => {};
  }

  const cached = sharedCache.get(page.id, signature);
  if (cached !== null) {
    onUpdate(cached);
    return () => {};
  }

  if (!isVisible) {
    return () => {};
  }

  const token = Symbol('thumb-sub');
  subscribers.set(token, {
    pageId: page.id,
    entry: { page, signature, onUpdate },
  });

  pendingJobs.set(page.id, { page, signature });
  scheduleDrain(false);

  return () => {
    subscribers.delete(token);
    let stillWatched = false;
    for (const sub of subscribers.values()) {
      if (sub.pageId === page.id) {
        stillWatched = true;
        break;
      }
    }
    if (!stillWatched) {
      pendingJobs.delete(page.id);
    }
  };
}

export function clearSharedThumbnailCache(): void {
  generationToken += 1;
  cancelScheduledDrain();
  pendingJobs.clear();
  sharedCache.clear();
}
