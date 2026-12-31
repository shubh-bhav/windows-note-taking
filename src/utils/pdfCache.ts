export const MAX_CACHED_PDF_DOCS = 6;
export const MAX_PDF_RENDER_DIM_PX = 3072;

export class LruPdfDocCache<T> {
  private readonly maxEntries: number;
  private readonly onEvict?: (doc: T) => void;
  private readonly map = new Map<string, T>();

  constructor(maxEntries = MAX_CACHED_PDF_DOCS, onEvict?: (doc: T) => void) {
    this.maxEntries = Math.max(1, maxEntries);
    this.onEvict = onEvict;
  }

  get size(): number {
    return this.map.size;
  }

  get(id: string): T | undefined {
    const found = this.map.get(id);
    if (found === undefined) return undefined;
    this.map.delete(id);
    this.map.set(id, found);
    return found;
  }

  set(id: string, doc: T): void {
    const existing = this.map.get(id);
    if (existing !== undefined) {
      if (existing !== doc) {
        this.onEvict?.(existing);
      }
      this.map.delete(id);
    }
    this.map.set(id, doc);

    while (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.map.get(oldestKey);
      this.map.delete(oldestKey);
      if (oldest !== undefined) {
        this.onEvict?.(oldest);
      }
    }
  }

  delete(id: string): void {
    const existing = this.map.get(id);
    if (existing === undefined) return;
    this.map.delete(id);
    this.onEvict?.(existing);
  }

  clear(): void {
    for (const doc of this.map.values()) {
      this.onEvict?.(doc);
    }
    this.map.clear();
  }
}

/**
 * Computes a bounded pixel density for PDF canvas rasterization so high zoom
 * never blows GPU VRAM while preserving crisp vector text.
 */
export function computePdfRenderDensity(
  pageWidth: number,
  pageHeight: number,
  zoom: number,
  dpr: number,
  isThumbnail: boolean
): number {
  if (isThumbnail) {
    return 0.5;
  }
  const safeDpr = Math.min(2, Math.max(1, dpr || 1));
  const rawDensity = Math.min(2.5, Math.max(1.25, zoom * safeDpr));
  const maxDim = Math.max(1, pageWidth, pageHeight);
  const dimCapDensity = MAX_PDF_RENDER_DIM_PX / maxDim;
  return Math.max(0.5, Math.min(rawDensity, dimCapDensity));
}
