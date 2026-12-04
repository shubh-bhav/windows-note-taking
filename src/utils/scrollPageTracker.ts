export interface PageViewportRect {
  pageId: string;
  top: number;
  bottom: number;
}

/**
 * Picks the page that should be treated as active while scrolling:
 * 1) Any page strictly spanning the viewport center line.
 * 2) Otherwise, the visible page whose vertical midpoint is closest to viewport center.
 */
export function findCenteredPageId(
  rects: PageViewportRect[],
  viewportTop: number,
  viewportBottom: number
): string | null {
  if (rects.length === 0) return null;
  const mid = (viewportTop + viewportBottom) * 0.5;

  let bestCenterMatch: string | null = null;
  let bestCenterDist = Infinity;

  let bestVisibleId: string | null = null;
  let bestVisibleDist = Infinity;

  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const overlap = Math.min(r.bottom, viewportBottom) - Math.max(r.top, viewportTop);
    const pageMid = (r.top + r.bottom) * 0.5;
    const distToMid = Math.abs(pageMid - mid);

    if (r.top <= mid && r.bottom >= mid) {
      if (distToMid < bestCenterDist) {
        bestCenterDist = distToMid;
        bestCenterMatch = r.pageId;
      }
    } else if (overlap > 0 && distToMid < bestVisibleDist) {
      bestVisibleDist = distToMid;
      bestVisibleId = r.pageId;
    }
  }

  return bestCenterMatch ?? bestVisibleId;
}
