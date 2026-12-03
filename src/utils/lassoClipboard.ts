import { clamp, translateStroke } from '../engine/inkEngine';
import { NotePage, PageImage, SelectionState, Stroke } from '../types/notebook';

export interface LassoClipboardPayload {
  strokes: Stroke[];
  images: PageImage[];
  bounds: { x: number; y: number; width: number; height: number };
}

function defaultId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function buildLassoClipboardPayload(
  page: NotePage,
  selection: SelectionState
): LassoClipboardPayload | null {
  if (page.id !== selection.pageId) return null;
  const sSet = new Set(selection.strokeIds);
  const iSet = new Set(selection.imageIds);

  const strokes: Stroke[] = page.strokes
    .filter((s) => sSet.has(s.id))
    .map((s) => ({
      ...s,
      points: s.points.map((pt) => ({ ...pt })),
    }));

  const images: PageImage[] = page.images
    .filter((im) => iSet.has(im.id))
    .map((im) => ({
      ...im,
      crop: im.crop ? { ...im.crop } : undefined,
    }));

  if (strokes.length === 0 && images.length === 0) return null;

  return {
    strokes,
    images,
    bounds: { ...selection.bounds },
  };
}

export function materializePastedLasso(
  payload: LassoClipboardPayload,
  targetPage: NotePage,
  targetPoint?: { x: number; y: number },
  makeId: (prefix: string) => string = defaultId
): {
  strokes: Stroke[];
  images: PageImage[];
  nextSelection: SelectionState;
} {
  const bw = Math.max(1, payload.bounds.width);
  const bh = Math.max(1, payload.bounds.height);
  const cx = payload.bounds.x + bw * 0.5;
  const cy = payload.bounds.y + bh * 0.5;

  let dx = targetPoint ? targetPoint.x - cx : 28;
  let dy = targetPoint ? targetPoint.y - cy : 28;

  // Keep pasted selection inside page bounds whenever it fits
  if (bw <= targetPage.width - 16) {
    const nextX = clamp(payload.bounds.x + dx, 8, targetPage.width - bw - 8);
    dx = nextX - payload.bounds.x;
  }
  if (bh <= targetPage.height - 16) {
    const nextY = clamp(payload.bounds.y + dy, 8, targetPage.height - bh - 8);
    dy = nextY - payload.bounds.y;
  }

  const now = Date.now();
  const strokes = payload.strokes.map((s) => ({
    ...translateStroke(s, dx, dy),
    id: makeId('st'),
    createdAt: now,
  }));

  let nextZ = targetPage.images.reduce((m, im) => Math.max(m, im.zIndex), 0);
  const images = payload.images.map((im) => {
    nextZ += 1;
    return {
      ...im,
      id: makeId('img'),
      x: im.x + dx,
      y: im.y + dy,
      zIndex: nextZ,
      crop: im.crop ? { ...im.crop } : undefined,
    };
  });

  return {
    strokes,
    images,
    nextSelection: {
      pageId: targetPage.id,
      strokeIds: strokes.map((s) => s.id),
      imageIds: images.map((im) => im.id),
      bounds: {
        x: payload.bounds.x + dx,
        y: payload.bounds.y + dy,
        width: payload.bounds.width,
        height: payload.bounds.height,
      },
    },
  };
}
