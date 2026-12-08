import {
  PX_PER_MM,
  ShapeKind,
  Stroke,
  StrokePoint,
  StrokeStyleKind,
} from '../types/notebook';
import {
  BoundingBox,
  boundsOverlap,
  getPointsBounds,
  getStrokeBoundsCached,
  isPointInPolygon,
  pointToSegmentDistance,
  Vec2,
} from '../engine/inkEngine';
import { buildShapePresetPoints } from './studioLogic';

export type ShapeResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const CLOSED_SHAPES = new Set<ShapeKind>([
  'rectangle',
  'circle',
  'triangle',
  'diamond',
  'star',
]);

export function isClosedShapeKind(shapeType?: ShapeKind): boolean {
  return Boolean(shapeType && CLOSED_SHAPES.has(shapeType));
}

export function getStrokeDashArray(
  strokeStyle: StrokeStyleKind | undefined,
  widthMm: number
): number[] {
  if (!strokeStyle || strokeStyle === 'solid') return [];
  const wPx = Math.max(1.2, widthMm * PX_PER_MM);
  if (strokeStyle === 'dashed') {
    return [Math.max(8, wPx * 3.2), Math.max(5, wPx * 2.0)];
  }
  return [0.1, Math.max(4.5, wPx * 2.0)];
}

export function normalizeShapeAngleDeg(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return Math.round(a);
}

export function getShapeStrokeVisualWidthPx(stroke: Stroke): number {
  const base = Math.max(1, stroke.widthMm * PX_PER_MM);
  return stroke.tool === 'highlighter' ? base * 2.2 : base;
}

export function hitTestShape(stroke: Stroke, pt: Vec2, hitTolerancePx = 10): boolean {
  if (!stroke.isShape || stroke.points.length < 2) return false;

  const box = getStrokeBoundsCached(stroke);
  const queryBox: BoundingBox = {
    x: pt.x - hitTolerancePx,
    y: pt.y - hitTolerancePx,
    width: hitTolerancePx * 2,
    height: hitTolerancePx * 2,
  };
  if (!boundsOverlap(box, queryBox)) return false;

  const halfW = getShapeStrokeVisualWidthPx(stroke) * 0.5;
  const threshold = halfW + hitTolerancePx;
  const pts = stroke.points;

  for (let i = 0; i < pts.length - 1; i++) {
    if (pointToSegmentDistance(pt, pts[i], pts[i + 1]) <= threshold) {
      return true;
    }
  }

  if (
    isClosedShapeKind(stroke.shapeType) &&
    stroke.fillColor &&
    (stroke.fillOpacity ?? 0.25) > 0.01 &&
    isPointInPolygon(pt, pts)
  ) {
    return true;
  }

  return false;
}

export function findTopShapeAtPoint(
  strokes: Stroke[],
  pt: Vec2,
  hitTolerancePx = 10
): Stroke | null {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const s = strokes[i];
    if (s.isShape && hitTestShape(s, pt, hitTolerancePx)) {
      return s;
    }
  }
  return null;
}

function rotateVecAround(pt: Vec2, center: Vec2, angleRad: number): Vec2 {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = pt.x - center.x;
  const dy = pt.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export interface LocalShapeFrame {
  center: Vec2;
  rotationDeg: number;
  box: BoundingBox;
  localPoints: StrokePoint[];
}

export function getShapeLocalFrame(stroke: Stroke): LocalShapeFrame {
  const rawBounds = getPointsBounds(stroke.points);
  const center = {
    x: rawBounds.x + rawBounds.width * 0.5,
    y: rawBounds.y + rawBounds.height * 0.5,
  };
  const rotationDeg = stroke.rotationDeg ?? 0;
  const rad = (-rotationDeg * Math.PI) / 180;

  const localPoints: StrokePoint[] =
    rotationDeg !== 0
      ? stroke.points.map((p) => {
          const rotated = rotateVecAround(p, center, rad);
          return { ...p, x: rotated.x, y: rotated.y };
        })
      : stroke.points;

  const localBounds = getPointsBounds(localPoints);
  const minDim = 20;
  const box: BoundingBox = {
    x:
      localBounds.width < minDim
        ? localBounds.x - (minDim - localBounds.width) * 0.5
        : localBounds.x,
    y:
      localBounds.height < minDim
        ? localBounds.y - (minDim - localBounds.height) * 0.5
        : localBounds.y,
    width: Math.max(minDim, localBounds.width),
    height: Math.max(minDim, localBounds.height),
  };

  return { center, rotationDeg, box, localPoints };
}

export function resizeShapeStroke(
  origStroke: Stroke,
  frame: LocalShapeFrame,
  handle: ShapeResizeHandle,
  worldDx: number,
  worldDy: number,
  keepAspect = false
): Stroke {
  const rad = (frame.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  // Project drag vector into the shape's local rotated axis frame
  const localDx = worldDx * cos + worldDy * sin;
  const localDy = -worldDx * sin + worldDy * cos;

  const orig = frame.box;
  let nextX = orig.x;
  let nextY = orig.y;
  let nextW = orig.width;
  let nextH = orig.height;
  const minSize = 18;

  if (handle.includes('e')) {
    nextW = Math.max(minSize, orig.width + localDx);
  }
  if (handle.includes('s')) {
    nextH = Math.max(minSize, orig.height + localDy);
  }
  if (handle.includes('w')) {
    const w = Math.max(minSize, orig.width - localDx);
    nextX = orig.x + (orig.width - w);
    nextW = w;
  }
  if (handle.includes('n')) {
    const h = Math.max(minSize, orig.height - localDy);
    nextY = orig.y + (orig.height - h);
    nextH = h;
  }

  if (keepAspect && (handle === 'nw' || handle === 'ne' || handle === 'se' || handle === 'sw')) {
    const ratio = orig.width / Math.max(1, orig.height);
    if (Math.abs(localDx) >= Math.abs(localDy)) {
      nextH = Math.max(minSize, nextW / ratio);
      if (handle.includes('n')) nextY = orig.y + (orig.height - nextH);
    } else {
      nextW = Math.max(minSize, nextH * ratio);
      if (handle.includes('w')) nextX = orig.x + (orig.width - nextW);
    }
  }

  const origW = Math.max(1, orig.width);
  const origH = Math.max(1, orig.height);
  const newLocalCenter = {
    x: nextX + nextW * 0.5,
    y: nextY + nextH * 0.5,
  };
  // Compute world offset of center shift so opposite edge stays pinned cleanly
  const centerShiftLocalX = newLocalCenter.x - frame.center.x;
  const centerShiftLocalY = newLocalCenter.y - frame.center.y;
  const newWorldCenter = {
    x: frame.center.x + centerShiftLocalX * cos - centerShiftLocalY * sin,
    y: frame.center.y + centerShiftLocalX * sin + centerShiftLocalY * cos,
  };

  const nextPoints = frame.localPoints.map((lp) => {
    const u = (lp.x - orig.x) / origW;
    const v = (lp.y - orig.y) / origH;
    const scaledLocalX = nextX + u * nextW;
    const scaledLocalY = nextY + v * nextH;
    const relX = scaledLocalX - newLocalCenter.x;
    const relY = scaledLocalY - newLocalCenter.y;
    return {
      ...lp,
      x: newWorldCenter.x + relX * cos - relY * sin,
      y: newWorldCenter.y + relX * sin + relY * cos,
    };
  });

  return {
    ...origStroke,
    points: nextPoints,
  };
}

export function rotateShapeStroke(
  origStroke: Stroke,
  center: Vec2,
  deltaDeg: number
): Stroke {
  const rad = (deltaDeg * Math.PI) / 180;
  return {
    ...origStroke,
    rotationDeg: normalizeShapeAngleDeg((origStroke.rotationDeg ?? 0) + deltaDeg),
    points: origStroke.points.map((p) => {
      const r = rotateVecAround(p, center, rad);
      return { ...p, x: r.x, y: r.y };
    }),
  };
}

export function moveShapeEndpoint(
  origStroke: Stroke,
  endpoint: 'start' | 'end',
  nextPt: Vec2
): Stroke {
  const kind = origStroke.shapeType;
  if ((kind !== 'line' && kind !== 'arrow') || origStroke.points.length < 2) {
    return origStroke;
  }
  const origStart = origStroke.points[0];
  const origEnd = origStroke.points[1];
  const start: StrokePoint =
    endpoint === 'start'
      ? { x: nextPt.x, y: nextPt.y, pressure: origStart.pressure }
      : origStart;
  const end: StrokePoint =
    endpoint === 'end'
      ? { x: nextPt.x, y: nextPt.y, pressure: origEnd.pressure }
      : origEnd;

  return {
    ...origStroke,
    rotationDeg: 0,
    points: buildShapePresetPoints(kind, start, end),
  };
}

export function getShapePointsSvgPolygonPath(stroke: Stroke): string {
  const pts = stroke.points;
  if (pts.length < 3) return '';
  return (
    pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
      .join(' ') + ' Z'
  );
}
