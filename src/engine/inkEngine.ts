import {
  PageImage,
  PenToolKind,
  PX_PER_MM,
  ShapeKind,
  Stroke,
  StrokePoint,
} from '../types/notebook';

export interface Vec2 {
  x: number;
  y: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Convert mm width (0.5mm - 10mm) to page pixel radius.
 */
export function mmToPx(widthMm: number): number {
  return widthMm * PX_PER_MM;
}

interface ProcessedPoint extends StrokePoint {
  cumLen: number;
  speed: number;
  tx: number;
  ty: number;
}

/**
 * Evaluates a centripetal Catmull-Rom spline (alpha = 0.5) using Barry-Goldman
 * parameterization so uneven chord lengths from fast handwriting never form cusps or overshoots.
 */
function evalCentripetalCatmullRom2D(
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  u: number
): Vec2 {
  const dt01 = Math.sqrt(Math.max(1e-4, Math.hypot(p1.x - p0.x, p1.y - p0.y)));
  const dt12 = Math.sqrt(Math.max(1e-4, Math.hypot(p2.x - p1.x, p2.y - p1.y)));
  const dt23 = Math.sqrt(Math.max(1e-4, Math.hypot(p3.x - p2.x, p3.y - p2.y)));

  const t0 = 0;
  const t1 = t0 + dt01;
  const t2 = t1 + dt12;
  const t3 = t2 + dt23;
  const t = t1 + u * dt12;

  const w01 = (t1 - t) / dt01;
  const w10 = (t - t0) / dt01;
  const a1x = w01 * p0.x + w10 * p1.x;
  const a1y = w01 * p0.y + w10 * p1.y;

  const w12 = (t2 - t) / dt12;
  const w21 = (t - t1) / dt12;
  const a2x = w12 * p1.x + w21 * p2.x;
  const a2y = w12 * p1.y + w21 * p2.y;

  const w23 = (t3 - t) / dt23;
  const w32 = (t - t2) / dt23;
  const a3x = w23 * p2.x + w32 * p3.x;
  const a3y = w23 * p2.y + w32 * p3.y;

  const dt02 = t2 - t0;
  const b1x = ((t2 - t) / dt02) * a1x + ((t - t0) / dt02) * a2x;
  const b1y = ((t2 - t) / dt02) * a1y + ((t - t0) / dt02) * a2y;

  const dt13 = t3 - t1;
  const b2x = ((t3 - t) / dt13) * a2x + ((t - t1) / dt13) * a3x;
  const b2y = ((t3 - t) / dt13) * a2y + ((t - t1) / dt13) * a3y;

  return {
    x: w12 * b1x + w21 * b2x,
    y: w12 * b1y + w21 * b2y,
  };
}

/**
 * Centripetal Catmull-Rom spline resampling + speed/distance-adaptive streamlining.
 * Slow micro-jitter is gently smoothed while fast, widely spaced letter curves track the pen faithfully.
 */
export function resamplePoints(
  points: StrokePoint[],
  step = 2.6,
  streamline = 0,
  isComplete = true
): StrokePoint[] {
  if (points.length <= 2) return points;

  // 1. Distance-adaptive streamline + pressure EMA smoothing
  const streamlined: StrokePoint[] = [];
  const firstP = clamp(points[0].pressure ?? 0.55, 0.05, 1);
  streamlined.push({ ...points[0], pressure: firstP });

  const slowAlpha = clamp(1 - streamline * 0.68, 0.42, 1);
  let sx = points[0].x;
  let sy = points[0].y;
  let sp = firstP;

  for (let i = 1; i < points.length; i++) {
    const raw = points[i];
    const isLast = i === points.length - 1;
    const rawStepDist = dist(points[i - 1], raw);
    const lagDist = Math.hypot(raw.x - sx, raw.y - sy);
    // When writing fast (larger step gaps), stay tightly anchored to raw pen coordinates so loops & curves never shrink
    const speedBlend = clamp((Math.max(rawStepDist, lagDist) - 2.0) / 9.0, 0, 1);
    const adaptiveAlpha = lerp(slowAlpha, 0.94, speedBlend);
    const alpha = isLast ? (isComplete ? 0.98 : Math.max(adaptiveAlpha, 0.9)) : adaptiveAlpha;

    sx = lerp(sx, raw.x, alpha);
    sy = lerp(sy, raw.y, alpha);
    const rp = clamp(raw.pressure ?? 0.55, 0.05, 1);
    sp = lerp(sp, rp, isLast ? 0.55 : 0.4);

    const prev = streamlined[streamlined.length - 1];
    if (dist(prev, { x: sx, y: sy }) >= 0.25 || isLast) {
      streamlined.push({
        x: sx,
        y: sy,
        pressure: sp,
        t: raw.t,
      });
    }
  }

  if (streamlined.length <= 2) return streamlined;

  // 2. Centripetal Catmull-Rom cubic spline subdivision across fast chords
  const maxSubdivStep = streamlined.length > 500 ? Math.max(step * 2.2, 6) : step;
  const result: StrokePoint[] = [streamlined[0]];

  for (let i = 0; i < streamlined.length - 1; i++) {
    const p1 = streamlined[i];
    const p2 = streamlined[i + 1];
    const p0 =
      i > 0
        ? streamlined[i - 1]
        : { ...p1, x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y };
    const p3 =
      i + 2 < streamlined.length
        ? streamlined[i + 2]
        : { ...p2, x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y };

    const segDist = dist(p1, p2);
    if (segDist < 0.05) continue;

    const subdivs =
      segDist > maxSubdivStep ? Math.min(24, Math.ceil(segDist / maxSubdivStep)) : 1;
    for (let s = 1; s <= subdivs; s++) {
      if (subdivs === 1) {
        result.push(p2);
      } else {
        const u = s / subdivs;
        const pos = evalCentripetalCatmullRom2D(p0, p1, p2, p3, u);
        result.push({
          x: pos.x,
          y: pos.y,
          pressure: lerp(p1.pressure, p2.pressure, u),
          t: p1.t !== undefined && p2.t !== undefined ? lerp(p1.t, p2.t, u) : p2.t,
        });
      }
    }
  }

  return result;
}

/**
 * Enriches smoothed curve points with cumulative arc length, EMA velocity, and bisector tangents.
 */
function computeCurveMetrics(pts: StrokePoint[]): ProcessedPoint[] {
  const n = pts.length;
  const out: ProcessedPoint[] = new Array(n);
  let cumLen = 0;
  let emaSpeed = 0.45;

  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    if (i > 0) {
      const prev = pts[i - 1];
      const segLen = dist(prev, curr);
      cumLen += segLen;
      const dt =
        curr.t !== undefined && prev.t !== undefined && curr.t > prev.t
          ? Math.max(1, curr.t - prev.t)
          : 14;
      const instSpeed = clamp(segLen / dt, 0, 4.5);
      emaSpeed = lerp(emaSpeed, instSpeed, 0.28);
    }

    const prevT = i > 0 ? pts[i - 1] : null;
    const nextT = i + 1 < n ? pts[i + 1] : null;
    let dx = 0;
    let dy = 0;

    if (prevT) {
      const inDx = curr.x - prevT.x;
      const inDy = curr.y - prevT.y;
      const inLen = Math.hypot(inDx, inDy);
      if (inLen > 1e-4) {
        dx += inDx / inLen;
        dy += inDy / inLen;
      }
    }
    if (nextT) {
      const outDx = nextT.x - curr.x;
      const outDy = nextT.y - curr.y;
      const outLen = Math.hypot(outDx, outDy);
      if (outLen > 1e-4) {
        dx += outDx / outLen;
        dy += outDy / outLen;
      }
    }

    const len = Math.hypot(dx, dy);
    if (len < 1e-4) {
      if (nextT) {
        const outDx = nextT.x - curr.x;
        const outDy = nextT.y - curr.y;
        const outLen = Math.hypot(outDx, outDy);
        dx = outLen > 1e-4 ? outDx / outLen : i > 0 ? out[i - 1].tx : 1;
        dy = outLen > 1e-4 ? outDy / outLen : i > 0 ? out[i - 1].ty : 0;
      } else {
        dx = i > 0 ? out[i - 1].tx : 1;
        dy = i > 0 ? out[i - 1].ty : 0;
      }
    } else {
      dx /= len;
      dy /= len;
    }

    out[i] = {
      ...curr,
      cumLen,
      speed: emaSpeed,
      tx: dx,
      ty: dy,
    };
  }

  return out;
}

function getStrokePointRadius(
  pt: ProcessedPoint,
  totalLen: number,
  baseWidthPx: number,
  tool: PenToolKind,
  isShape: boolean,
  isComplete: boolean
): number {
  const half = baseWidthPx * 0.5;
  if (isShape) {
    return half;
  }

  const p = clamp(pt.pressure ?? 0.55, 0.05, 1);

  if (tool === 'highlighter') {
    const angle = Math.atan2(pt.ty, pt.tx);
    const nibAngle = -Math.PI / 6;
    const nibFactor = 0.74 + 0.26 * Math.abs(Math.sin(angle - nibAngle));
    return half * 2.2 * nibFactor;
  }

  if (tool === 'ballpoint') {
    // Precision ballpoint: steady ink flow with subtle pressure & tiny tip round-in
    const pFactor = 0.76 + 0.36 * p;
    const vFactor = clamp(1.03 - pt.speed * 0.04, 0.88, 1.03);
    const tipFadeStart = totalLen > 6 ? clamp(pt.cumLen / Math.min(5, totalLen * 0.15), 0, 1) : 1;
    const tipFadeEnd =
      isComplete && totalLen > 6
        ? clamp((totalLen - pt.cumLen) / Math.min(5, totalLen * 0.15), 0, 1)
        : 1;
    const tipTaper = 0.85 + 0.15 * Math.min(tipFadeStart, tipFadeEnd);
    return Math.max(0.32, half * pFactor * vFactor * tipTaper);
  }

  // Fountain pen: responsive pressure + true velocity thinning + 36deg calligraphy nib + arc-length taper
  const pCurve = Math.pow(p, 0.78);
  const velocityFactor = clamp(1.08 - pt.speed * 0.13, 0.68, 1.08);
  const angle = Math.atan2(pt.ty, pt.tx);
  const nibAngle = Math.PI / 5;
  const calligraphy = 0.87 + 0.13 * Math.cos(2 * (angle - nibAngle));

  const startTaperLen = Math.min(11, totalLen * 0.18);
  let startTaper = 1;
  if (startTaperLen > 1 && pt.cumLen < startTaperLen) {
    const u = clamp(pt.cumLen / startTaperLen, 0, 1);
    startTaper = 0.46 + 0.54 * Math.sin((u * Math.PI) * 0.5);
  }

  let endTaper = 1;
  if (isComplete && totalLen > 4) {
    const endTaperLen = clamp(10 + pt.speed * 5, 8, Math.min(20, totalLen * 0.28));
    const distFromEnd = totalLen - pt.cumLen;
    if (distFromEnd < endTaperLen) {
      const u = clamp(distFromEnd / endTaperLen, 0, 1);
      endTaper = 0.22 + 0.78 * Math.sin((u * Math.PI) * 0.5);
    }
  } else if (!isComplete && totalLen > 4) {
    const distFromEnd = totalLen - pt.cumLen;
    if (distFromEnd < 4) {
      const u = clamp(distFromEnd / 4, 0, 1);
      endTaper = 0.78 + 0.22 * u;
    }
  }

  return Math.max(
    0.26,
    half * (0.32 + 0.98 * pCurve) * velocityFactor * calligraphy * Math.min(startTaper, endTaper)
  );
}

/**
 * Generates a clean, self-intersection-free closed variable-width outline polygon
 * for a vector stroke, with rounded corner arcs on sharp bends and smooth semicircular caps.
 */
export function generateStrokeOutline(stroke: Stroke, isComplete = true): Vec2[] {
  const raw = stroke.points;
  if (raw.length === 0) return [];

  const baseWidthPx = mmToPx(stroke.widthMm);
  const isShape = Boolean(stroke.isShape);

  // Single tap / dot
  if (raw.length === 1 || (raw.length === 2 && dist(raw[0], raw[1]) < 0.4)) {
    const pt = raw[0];
    const r =
      stroke.tool === 'highlighter'
        ? baseWidthPx * 1.05
        : Math.max(0.55, baseWidthPx * 0.5 * (0.55 + 0.55 * clamp(pt.pressure ?? 0.55, 0.1, 1)));
    const circle: Vec2[] = [];
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      circle.push({ x: pt.x + Math.cos(a) * r, y: pt.y + Math.sin(a) * r });
    }
    return circle;
  }

  const streamlineFactor =
    stroke.tool === 'highlighter' ? 0.52 : stroke.tool === 'ballpoint' ? 0.34 : 0.44;
  const smoothed = isShape ? raw : resamplePoints(raw, 2.6, streamlineFactor, isComplete);
  if (smoothed.length < 2) return [];

  const pts = computeCurveMetrics(smoothed);
  const n = pts.length;
  const totalLen = pts[n - 1].cumLen;

  const leftPts: Vec2[] = [];
  const rightPts: Vec2[] = [];
  let prevTx = pts[0].tx;
  let prevTy = pts[0].ty;
  let startRadius = baseWidthPx * 0.5;
  let endRadius = baseWidthPx * 0.5;

  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const r = getStrokePointRadius(curr, totalLen, baseWidthPx, stroke.tool, isShape, isComplete);
    if (i === 0) startRadius = r;
    if (i === n - 1) endRadius = r;

    if (stroke.tool === 'highlighter' && !isShape) {
      const chiselAngle = -Math.PI / 6;
      const cx = Math.cos(chiselAngle) * (baseWidthPx * 0.45);
      const cy = Math.sin(chiselAngle) * (baseWidthPx * 1.15);
      leftPts.push({ x: curr.x - cx, y: curr.y - cy });
      rightPts.push({ x: curr.x + cx, y: curr.y + cy });
      continue;
    }

    const tx = curr.tx;
    const ty = curr.ty;
    const nx = -ty;
    const ny = tx;

    // Detect sharp direction bends and insert smooth outer bevel/arc so curves never bowtie
    if (i > 0) {
      const dot = prevTx * tx + prevTy * ty;
      if (dot < 0.35) {
        const cross = prevTx * ty - prevTy * tx;
        const steps = 3;
        if (cross > 0) {
          // Right side is outer arc: prev right normal (prevTy, -prevTx) -> curr right normal (-ny, -nx)
          const aPrevRight = Math.atan2(-prevTx, prevTy);
          const aCurrRight = Math.atan2(-ny, -nx);
          for (let s = 1; s < steps; s++) {
            const ang = lerpAngle(aPrevRight, aCurrRight, s / steps);
            rightPts.push({ x: curr.x + Math.cos(ang) * r, y: curr.y + Math.sin(ang) * r });
          }
        } else {
          // Left side is outer arc: prev left normal (-prevTy, prevTx) -> curr left normal (ny, nx)
          const aPrevLeft = Math.atan2(prevTx, -prevTy);
          const aCurrLeft = Math.atan2(ny, nx);
          for (let s = 1; s < steps; s++) {
            const ang = lerpAngle(aPrevLeft, aCurrLeft, s / steps);
            leftPts.push({ x: curr.x + Math.cos(ang) * r, y: curr.y + Math.sin(ang) * r });
          }
        }
      }
    }

    leftPts.push({ x: curr.x + nx * r, y: curr.y + ny * r });
    rightPts.push({ x: curr.x - nx * r, y: curr.y - ny * r });
    prevTx = tx;
    prevTy = ty;
  }

  // Smooth semicircular start & end caps for non-highlighter strokes
  const capPointsStart: Vec2[] = [];
  const capPointsEnd: Vec2[] = [];

  if (stroke.tool !== 'highlighter' && leftPts.length > 0 && rightPts.length > 0) {
    const startPt = pts[0];
    const startAngle = Math.atan2(pts[0].ty, pts[0].tx);
    const capSteps = 6;
    for (let s = 1; s < capSteps; s++) {
      const a = startAngle + Math.PI * 0.5 + (s / capSteps) * Math.PI;
      capPointsStart.push({
        x: startPt.x + Math.cos(a) * startRadius,
        y: startPt.y + Math.sin(a) * startRadius,
      });
    }

    const endPt = pts[n - 1];
    const endAngle = Math.atan2(pts[n - 1].ty, pts[n - 1].tx);
    for (let s = 1; s < capSteps; s++) {
      const a = endAngle + Math.PI * 0.5 - (s / capSteps) * Math.PI;
      capPointsEnd.push({
        x: endPt.x + Math.cos(a) * endRadius,
        y: endPt.y + Math.sin(a) * endRadius,
      });
    }
  }

  return [...leftPts, ...capPointsEnd, ...rightPts.reverse(), ...capPointsStart];
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

const svgPathCache = new WeakMap<Stroke, string>();

function outlineToQuadraticSvgPath(outline: Vec2[]): string {
  if (outline.length < 3) return '';
  const len = outline.length;
  const parts: string[] = new Array(len + 1);
  const firstMidX = (outline[0].x + outline[1].x) * 0.5;
  const firstMidY = (outline[0].y + outline[1].y) * 0.5;
  parts[0] = `M ${firstMidX.toFixed(2)} ${firstMidY.toFixed(2)}`;

  for (let i = 1; i < len; i++) {
    const curr = outline[i];
    const next = outline[i + 1 < len ? i + 1 : 0];
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    parts[i] = `Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`;
  }

  parts[len] = 'Z';
  return parts.join(' ');
}

/**
 * Generates an SVG path string directly from live pointer points using the exact same
 * vector outline math as committed strokes so live ink never jumps or blurs at any zoom.
 */
export function strokePointsToSvgPath(
  points: StrokePoint[],
  tool: PenToolKind,
  widthMm: number,
  isComplete = false,
  isShape = false,
  shapeType?: ShapeKind
): string {
  if (points.length === 0) return '';
  const transientStroke: Stroke = {
    id: '',
    tool,
    color: '#000',
    widthMm,
    opacity: 1,
    points,
    isShape,
    shapeType,
    createdAt: 0,
  };
  if (isShape && shapeType && shapeType !== 'circle') {
    return generateRoundedPolylineOutlinePath(transientStroke);
  }
  return outlineToQuadraticSvgPath(generateStrokeOutline(transientStroke, isComplete));
}

const path2dCache = new WeakMap<Stroke, Path2D>();
const centerPath2dCache = new WeakMap<Stroke, Path2D>();

/**
 * Converts a stroke's variable-width outline polygon into a smooth quadratic-Bezier SVG path string.
 * Results are WeakMap-cached per immutable Stroke object for O(1) re-renders.
 */
export function strokeToSvgPath(stroke: Stroke): string {
  const cached = svgPathCache.get(stroke);
  if (cached !== undefined) return cached;

  let pathStr = '';
  // Snapped geometric shapes with sharp corners look cleanest as crisp rounded capsules
  if (stroke.isShape && stroke.shapeType && stroke.shapeType !== 'circle') {
    pathStr = generateRoundedPolylineOutlinePath(stroke);
    svgPathCache.set(stroke, pathStr);
    return pathStr;
  }

  const outline = generateStrokeOutline(stroke, true);
  pathStr = outlineToQuadraticSvgPath(outline);
  svgPathCache.set(stroke, pathStr);
  return pathStr;
}

/**
 * Returns a WeakMap-cached Path2D object for hardware-accelerated Skia canvas drawing.
 */
export function strokeToPath2D(stroke: Stroke): Path2D | null {
  if (typeof Path2D === 'undefined') return null;
  const cached = path2dCache.get(stroke);
  if (cached) return cached;
  const d = strokeToSvgPath(stroke);
  if (!d) return null;
  const path2d = new Path2D(d);
  path2dCache.set(stroke, path2d);
  return path2d;
}

function strokeToCenterlinePath2D(stroke: Stroke): Path2D | null {
  if (typeof Path2D === 'undefined') return null;
  const cached = centerPath2dCache.get(stroke);
  if (cached) return cached;
  const d = strokeToCenterlinePath(stroke);
  if (!d) return null;
  const path2d = new Path2D(d);
  centerPath2dCache.set(stroke, path2d);
  return path2d;
}

function isClosedVectorShape(stroke: Stroke): boolean {
  return (
    Boolean(stroke.isShape) &&
    (stroke.shapeType === 'rectangle' ||
      stroke.shapeType === 'circle' ||
      stroke.shapeType === 'triangle' ||
      stroke.shapeType === 'diamond' ||
      stroke.shapeType === 'star')
  );
}

/**
 * Draws a single vector stroke onto a 2D canvas using its cached Path2D outline,
 * plus optional shape interior fills and dashed/dotted border styles.
 */
export function drawStrokeOnCanvas(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  isSelected = false,
  overrideOpacity?: number
): void {
  if (
    isClosedVectorShape(stroke) &&
    stroke.fillColor &&
    (stroke.fillOpacity ?? 0.25) > 0 &&
    stroke.points.length >= 3
  ) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.closePath();
    ctx.globalAlpha = clamp(stroke.fillOpacity ?? 0.25, 0, 1);
    ctx.fillStyle = stroke.fillColor;
    ctx.fill();
    ctx.restore();
  }

  if (stroke.isShape && (stroke.strokeStyle === 'dashed' || stroke.strokeStyle === 'dotted')) {
    const centerPath = strokeToCenterlinePath2D(stroke);
    if (centerPath) {
      const wPx = Math.max(1.2, mmToPx(stroke.widthMm) * (stroke.tool === 'highlighter' ? 2.2 : 1));
      const dash =
        stroke.strokeStyle === 'dashed'
          ? [Math.max(8, wPx * 3.2), Math.max(5, wPx * 2.0)]
          : [0.1, Math.max(4.5, wPx * 2.0)];
      ctx.save();
      ctx.globalAlpha = clamp(overrideOpacity ?? stroke.opacity, 0, 1);
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = wPx;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash(dash);
      ctx.stroke(centerPath);
      if (isSelected) {
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = stroke.tool === 'highlighter' ? 1.5 : 1.2;
        ctx.stroke(centerPath);
      }
      ctx.restore();
      return;
    }
  }

  const path2d = strokeToPath2D(stroke);
  if (!path2d) return;
  ctx.globalAlpha = clamp(overrideOpacity ?? stroke.opacity, 0, 1);
  ctx.fillStyle = stroke.color;
  ctx.fill(path2d);
  if (isSelected) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = stroke.tool === 'highlighter' ? 1.5 : 1.2;
    ctx.stroke(path2d);
  }
}

/**
 * Checks whether `next` is strictly `prev` plus one newly appended stroke so canvas layers
 * can paint only the new stroke in O(1) instead of redrawing thousands of existing strokes.
 */
export function canAppendIncrementalStroke(prev: Stroke[], next: Stroke[]): boolean {
  if (next.length !== prev.length + 1) return false;
  for (let i = 0; i < prev.length; i++) {
    if (prev[i] !== next[i]) return false;
  }
  return true;
}

function traceOutlineQuadraticPath(ctx: CanvasRenderingContext2D, outline: Vec2[]): BoundingBox | null {
  const len = outline.length;
  if (len < 3) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  ctx.beginPath();
  const firstMidX = (outline[0].x + outline[1].x) * 0.5;
  const firstMidY = (outline[0].y + outline[1].y) * 0.5;
  ctx.moveTo(firstMidX, firstMidY);

  for (let i = 0; i < len; i++) {
    const p = outline[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i >= 1) {
      const next = outline[i + 1 < len ? i + 1 : 0];
      ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) * 0.5, (p.y + next.y) * 0.5);
    }
  }
  ctx.closePath();

  const pad = 4;
  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
}

/**
 * Draws an in-progress live stroke directly onto a 2D canvas without SVG string
 * serialization or DOM mutation, returning its page-space dirty bounding box.
 */
export function drawLiveStrokeOnCanvas(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  tool: PenToolKind,
  widthMm: number,
  color: string,
  opacity: number,
  isShape = false,
  shapeType?: ShapeKind
): BoundingBox | null {
  if (points.length === 0) return null;

  const effectiveOpacity = clamp(tool === 'highlighter' ? Math.min(opacity, 0.36) : opacity, 0, 1);

  if (isShape && shapeType && shapeType !== 'circle') {
    const transientStroke: Stroke = {
      id: '',
      tool,
      color,
      widthMm,
      opacity: effectiveOpacity,
      points,
      isShape,
      shapeType,
      createdAt: 0,
    };
    const path2d =
      typeof Path2D !== 'undefined'
        ? new Path2D(generateRoundedPolylineOutlinePath(transientStroke))
        : null;
    if (path2d) {
      ctx.globalAlpha = effectiveOpacity;
      ctx.fillStyle = color;
      ctx.fill(path2d);
      ctx.globalAlpha = 1;
      const b = getPointsBounds(points);
      const pad = mmToPx(widthMm) * 1.5 + 8;
      return {
        x: b.x - pad,
        y: b.y - pad,
        width: b.width + pad * 2,
        height: b.height + pad * 2,
      };
    }
  }

  const outline = generateStrokeOutline(
    {
      id: '',
      tool,
      color,
      widthMm,
      opacity: effectiveOpacity,
      points,
      isShape,
      shapeType,
      createdAt: 0,
    },
    Boolean(isShape)
  );
  const bounds = traceOutlineQuadraticPath(ctx, outline);
  if (!bounds) return null;

  ctx.globalAlpha = effectiveOpacity;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 1;
  return bounds;
}

/**
 * Generates an open SVG center-line path for sharp vector shapes (line, arrow, rectangle, triangle)
 * used both in SVG rendering and PDF export.
 */
export function strokeToCenterlinePath(stroke: Stroke): string {
  const pts = stroke.points;
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} L ${(pts[0].x + 0.1).toFixed(2)} ${pts[0].y.toFixed(2)}`;
  }

  // Handle arrow with separate shaft + head wings if shapeType === 'arrow'
  if (stroke.shapeType === 'arrow' && pts.length === 5) {
    // pts: [start, tip, leftWing, tip, rightWing]
    return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} L ${pts[1].x.toFixed(2)} ${pts[1].y.toFixed(2)} M ${pts[2].x.toFixed(2)} ${pts[2].y.toFixed(2)} L ${pts[1].x.toFixed(2)} ${pts[1].y.toFixed(2)} L ${pts[4].x.toFixed(2)} ${pts[4].y.toFixed(2)}`;
  }

  return pts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');
}

function generateRoundedPolylineOutlinePath(stroke: Stroke): string {
  // For snapped shapes (line, arrow, rect, triangle), build closed capsules for each segment
  const pts = stroke.points;
  if (pts.length < 2) return '';
  const r = Math.max(0.6, mmToPx(stroke.widthMm) * (stroke.tool === 'highlighter' ? 1.1 : 0.5));

  const segments: Array<[Vec2, Vec2]> = [];
  if (stroke.shapeType === 'arrow' && pts.length === 5) {
    segments.push([pts[0], pts[1]], [pts[2], pts[1]], [pts[4], pts[1]]);
  } else {
    for (let i = 0; i < pts.length - 1; i++) {
      segments.push([pts[i], pts[i + 1]]);
    }
  }

  return segments
    .map(([a, b]) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.01) return '';
      const nx = (-dy / len) * r;
      const ny = (dx / len) * r;
      const angle = Math.atan2(dy, dx);
      // Rounded capsule path
      const p1x = a.x + nx;
      const p1y = a.y + ny;
      const p2x = b.x + nx;
      const p2y = b.y + ny;
      const p3x = b.x - nx;
      const p3y = b.y - ny;
      const p4x = a.x - nx;
      const p4y = a.y - ny;
      const endArcX = b.x + Math.cos(angle) * r;
      const endArcY = b.y + Math.sin(angle) * r;
      const startArcX = a.x - Math.cos(angle) * r;
      const startArcY = a.y - Math.sin(angle) * r;
      return `M ${p1x.toFixed(2)} ${p1y.toFixed(2)} L ${p2x.toFixed(2)} ${p2y.toFixed(2)} Q ${(b.x + nx + Math.cos(angle) * r).toFixed(2)} ${(b.y + ny + Math.sin(angle) * r).toFixed(2)} ${endArcX.toFixed(2)} ${endArcY.toFixed(2)} Q ${(b.x - nx + Math.cos(angle) * r).toFixed(2)} ${(b.y - ny + Math.sin(angle) * r).toFixed(2)} ${p3x.toFixed(2)} ${p3y.toFixed(2)} L ${p4x.toFixed(2)} ${p4y.toFixed(2)} Q ${(a.x - nx - Math.cos(angle) * r).toFixed(2)} ${(a.y - ny - Math.sin(angle) * r).toFixed(2)} ${startArcX.toFixed(2)} ${startArcY.toFixed(2)} Q ${(a.x + nx - Math.cos(angle) * r).toFixed(2)} ${(a.y + ny - Math.sin(angle) * r).toFixed(2)} ${p1x.toFixed(2)} ${p1y.toFixed(2)} Z`;
    })
    .filter(Boolean)
    .join(' ');
}

/**
 * Ramer-Douglas-Peucker polyline simplification.
 */
export function rdpSimplify(points: Vec2[], epsilon: number): Vec2[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let maxIdx = 0;
  const first = points[0];
  const last = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const d = pointToSegmentDistance(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }

  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, maxIdx + 1), epsilon);
    const right = rdpSimplify(points.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

export function pointToSegmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return dist(p, a);
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
}

export function getPointsBounds(points: Vec2[]): BoundingBox {
  if (points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

const strokeBoundsCache = new WeakMap<Stroke, BoundingBox>();

export function getStrokeBounds(stroke: Stroke): BoundingBox {
  const b = getPointsBounds(stroke.points);
  const pad = mmToPx(stroke.widthMm) * (stroke.tool === 'highlighter' ? 1.2 : 0.75);
  return {
    x: b.x - pad,
    y: b.y - pad,
    width: b.width + pad * 2,
    height: b.height + pad * 2,
  };
}

/**
 * Returns a WeakMap-cached stroke bounding box for immutable Stroke objects.
 * Accelerates eraser and lasso hit-testing by skipping distant strokes in O(1).
 */
export function getStrokeBoundsCached(stroke: Stroke): BoundingBox {
  const cached = strokeBoundsCache.get(stroke);
  if (cached) return cached;
  const computed = getStrokeBounds(stroke);
  strokeBoundsCache.set(stroke, computed);
  return computed;
}

export function boundsOverlap(a: BoundingBox, b: BoundingBox): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

/**
 * Recognizes rough hand-drawn shapes (line, arrow, rectangle, circle, triangle)
 * and returns snapped vector geometry points, or null if no shape matched.
 */
export function recognizeShape(
  points: StrokePoint[],
  tool: PenToolKind
): { shapeType: ShapeKind; points: StrokePoint[] } | null {
  if (points.length < 4) return null;
  const bounds = getPointsBounds(points);
  const diag = Math.hypot(bounds.width, bounds.height);
  if (diag < 22) return null;

  const avgPressure =
    points.reduce((acc, p) => acc + clamp(p.pressure ?? 0.55, 0.2, 0.9), 0) / points.length;
  const makePt = (x: number, y: number): StrokePoint => ({ x, y, pressure: avgPressure });

  let pathLen = 0;
  for (let i = 1; i < points.length; i++) {
    pathLen += dist(points[i - 1], points[i]);
  }
  if (pathLen < 20) return null;

  const start = points[0];
  const end = points[points.length - 1];
  const chord = dist(start, end);

  // 1. Straight line check (works for Highlighter hold-to-snap and Pens)
  if (chord / pathLen > 0.9) {
    // Also snap nearly horizontal/vertical lines cleanly within 5 degrees
    let endX = end.x;
    let endY = end.y;
    const angle = Math.atan2(endY - start.y, endX - start.x);
    const snapDeg = (5 * Math.PI) / 180;
    const nearestCardinal = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
    if (Math.abs(angle - nearestCardinal) < snapDeg) {
      const len = chord;
      endX = start.x + Math.cos(nearestCardinal) * len;
      endY = start.y + Math.sin(nearestCardinal) * len;
    }
    return {
      shapeType: 'line',
      points: [makePt(start.x, start.y), makePt(endX, endY)],
    };
  }

  // Highlighter only snaps straight lines
  if (tool === 'highlighter') return null;

  // 2. Arrow detection: long shaft ending in a sharp barb turn at the tip
  // Find point farthest from start
  let maxDistFromStart = 0;
  let tipIdx = 0;
  for (let i = 1; i < points.length; i++) {
    const d = dist(start, points[i]);
    if (d > maxDistFromStart) {
      maxDistFromStart = d;
      tipIdx = i;
    }
  }
  const tip = points[tipIdx];
  const shaftToTipLen = (() => {
    let s = 0;
    for (let i = 1; i <= tipIdx; i++) s += dist(points[i - 1], points[i]);
    return s;
  })();

  if (
    tipIdx >= Math.floor(points.length * 0.45) &&
    tipIdx <= points.length - 2 &&
    maxDistFromStart > 36 &&
    maxDistFromStart / Math.max(1, shaftToTipLen) > 0.85 &&
    dist(tip, end) > 8 &&
    dist(tip, end) < maxDistFromStart * 0.55
  ) {
    const shaftDx = tip.x - start.x;
    const shaftDy = tip.y - start.y;
    const barbDx = end.x - tip.x;
    const barbDy = end.y - tip.y;
    const dot =
      (shaftDx * barbDx + shaftDy * barbDy) /
      (Math.max(1e-4, Math.hypot(shaftDx, shaftDy) * Math.hypot(barbDx, barbDy)));
    if (dot <= 0.15) {
      const angle = Math.atan2(tip.y - start.y, tip.x - start.x);
      const headLen = clamp(maxDistFromStart * 0.18, 12, 28);
      const spread = Math.PI / 6; // 30 deg arrowhead wings
      const leftWing = makePt(
        tip.x - Math.cos(angle - spread) * headLen,
        tip.y - Math.sin(angle - spread) * headLen
      );
      const rightWing = makePt(
        tip.x - Math.cos(angle + spread) * headLen,
        tip.y - Math.sin(angle + spread) * headLen
      );
      return {
        shapeType: 'arrow',
        points: [makePt(start.x, start.y), makePt(tip.x, tip.y), leftWing, makePt(tip.x, tip.y), rightWing],
      };
    }
  }

  // 3. Closed shapes: Circle / Ellipse, Triangle, Rectangle
  const closeDist = dist(start, end);
  if (closeDist <= Math.max(48, diag * 0.32)) {
    const cx = bounds.x + bounds.width * 0.5;
    const cy = bounds.y + bounds.height * 0.5;
    const rx = Math.max(1, bounds.width * 0.5);
    const ry = Math.max(1, bounds.height * 0.5);

    // Check ellipse / circle fit
    let ellipseErrSum = 0;
    for (const p of points) {
      const nx = (p.x - cx) / rx;
      const ny = (p.y - cy) / ry;
      ellipseErrSum += Math.abs(Math.sqrt(nx * nx + ny * ny) - 1);
    }
    const meanEllipseErr = ellipseErrSum / points.length;

    // Check bounding-box perimeter fit (distinguishes rectangles from ellipses)
    let bboxErrSum = 0;
    for (const p of points) {
      const dLeft = Math.abs(p.x - bounds.x);
      const dRight = Math.abs(p.x - (bounds.x + bounds.width));
      const dTop = Math.abs(p.y - bounds.y);
      const dBottom = Math.abs(p.y - (bounds.y + bounds.height));
      bboxErrSum += Math.min(dLeft, dRight, dTop, dBottom);
    }
    const meanBboxErr = bboxErrSum / points.length / Math.max(1, diag);

    // Simplify closed loop with RDP
    const closedInput = [...points, points[0]];
    const simplified = rdpSimplify(closedInput, diag * 0.068);
    // Remove duplicate end vertex for corner count
    const vertices =
      simplified.length > 1 && dist(simplified[0], simplified[simplified.length - 1]) < diag * 0.1
        ? simplified.slice(0, -1)
        : simplified;

    if (meanEllipseErr < 0.18 && meanEllipseErr < meanBboxErr * 1.4 && vertices.length >= 5) {
      // Snap circle if aspect ratio is near 1:1, else smooth ellipse
      const aspect = rx / ry;
      const finalRx = aspect > 0.84 && aspect < 1.18 ? (rx + ry) * 0.5 : rx;
      const finalRy = aspect > 0.84 && aspect < 1.18 ? (rx + ry) * 0.5 : ry;
      const circlePts: StrokePoint[] = [];
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        circlePts.push(makePt(cx + Math.cos(a) * finalRx, cy + Math.sin(a) * finalRy));
      }
      return { shapeType: 'circle', points: circlePts };
    }

    if (vertices.length === 3) {
      return {
        shapeType: 'triangle',
        points: [
          makePt(vertices[0].x, vertices[0].y),
          makePt(vertices[1].x, vertices[1].y),
          makePt(vertices[2].x, vertices[2].y),
          makePt(vertices[0].x, vertices[0].y),
        ],
      };
    }

    if (vertices.length === 4 || meanBboxErr < 0.065) {
      const x1 = bounds.x;
      const y1 = bounds.y;
      const x2 = bounds.x + bounds.width;
      const y2 = bounds.y + bounds.height;
      return {
        shapeType: 'rectangle',
        points: [makePt(x1, y1), makePt(x2, y1), makePt(x2, y2), makePt(x1, y2), makePt(x1, y1)],
      };
    }

    if (meanEllipseErr < 0.23) {
      const circlePts: StrokePoint[] = [];
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        circlePts.push(makePt(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry));
      }
      return { shapeType: 'circle', points: circlePts };
    }
  }

  return null;
}

/**
 * Hit-test if a circle (eraser) touches a stroke, using cached AABB rejection first.
 */
export function doesCircleTouchStroke(
  stroke: Stroke,
  cx: number,
  cy: number,
  eraserRadius: number
): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;

  const box = getStrokeBoundsCached(stroke);
  const rejectMargin = eraserRadius + 2;
  if (
    cx < box.x - rejectMargin ||
    cx > box.x + box.width + rejectMargin ||
    cy < box.y - rejectMargin ||
    cy > box.y + box.height + rejectMargin
  ) {
    return false;
  }

  const halfW = mmToPx(stroke.widthMm) * (stroke.tool === 'highlighter' ? 1.1 : 0.5);
  const threshold = eraserRadius + halfW;
  const center = { x: cx, y: cy };
  if (pts.length === 1) return dist(pts[0], center) <= threshold;

  for (let i = 0; i < pts.length - 1; i++) {
    if (pointToSegmentDistance(center, pts[i], pts[i + 1]) <= threshold) {
      return true;
    }
  }
  return false;
}

/**
 * Stroke Eraser: removes entire strokes touched by the eraser circle.
 */
export function eraseStrokesByStroke(
  strokes: Stroke[],
  cx: number,
  cy: number,
  eraserRadius: number,
  highlighterOnly: boolean
): { strokes: Stroke[]; changed: boolean } {
  let changed = false;
  const next = strokes.filter((s) => {
    if (s.locked) return true;
    if (highlighterOnly && s.tool !== 'highlighter') return true;
    if (doesCircleTouchStroke(s, cx, cy, eraserRadius)) {
      changed = true;
      return false;
    }
    return true;
  });
  return { strokes: changed ? next : strokes, changed };
}

/**
 * Compute intersections of segment AB with circle (C, r), returning sorted t in (0, 1).
 */
function segmentCircleIntersections(a: Vec2, b: Vec2, c: Vec2, r: number): number[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const fx = a.x - c.x;
  const fy = a.y - c.y;
  const A = dx * dx + dy * dy;
  if (A < 1e-8) return [];
  const B = 2 * (fx * dx + fy * dy);
  const C = fx * fx + fy * fy - r * r;
  const disc = B * B - 4 * A * C;
  if (disc <= 0) return [];
  const sqrtD = Math.sqrt(disc);
  const t1 = (-B - sqrtD) / (2 * A);
  const t2 = (-B + sqrtD) / (2 * A);
  const hits: number[] = [];
  if (t1 > 0.001 && t1 < 0.999) hits.push(t1);
  if (t2 > 0.001 && t2 < 0.999 && Math.abs(t2 - t1) > 0.001) hits.push(t2);
  return hits.sort((u, v) => u - v);
}

/**
 * Precision Eraser: splits touched strokes at the eraser circle boundary,
 * preserving unaffected segments as separate crisp vector strokes.
 */
export function eraseStrokesPrecision(
  strokes: Stroke[],
  cx: number,
  cy: number,
  eraserRadius: number,
  highlighterOnly: boolean,
  idFactory: () => string
): { strokes: Stroke[]; changed: boolean } {
  const center = { x: cx, y: cy };
  let changed = false;
  const result: Stroke[] = [];

  for (const stroke of strokes) {
    if (stroke.locked) {
      result.push(stroke);
      continue;
    }
    if (highlighterOnly && stroke.tool !== 'highlighter') {
      result.push(stroke);
      continue;
    }

    if (!doesCircleTouchStroke(stroke, cx, cy, eraserRadius)) {
      result.push(stroke);
      continue;
    }

    changed = true;
    const pts = stroke.points;
    if (pts.length <= 1) {
      // Single dot touched -> deleted
      continue;
    }

    const r = eraserRadius + mmToPx(stroke.widthMm) * 0.25;
    const chunks: StrokePoint[][] = [];
    let current: StrokePoint[] = [];

    const isInside = (p: Vec2) => dist(p, center) <= r;

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const aIn = isInside(a);
      const bIn = isInside(b);

      if (i === 0 && !aIn) {
        current.push(a);
      }

      const hits = segmentCircleIntersections(a, b, center, r);

      if (hits.length === 0) {
        if (!aIn && !bIn) {
          current.push(b);
        } else if (aIn && bIn) {
          if (current.length > 0) {
            chunks.push(current);
            current = [];
          }
        }
      } else if (hits.length === 1) {
        const t = hits[0];
        const edgePt: StrokePoint = {
          x: lerp(a.x, b.x, t),
          y: lerp(a.y, b.y, t),
          pressure: lerp(a.pressure, b.pressure, t),
        };
        if (!aIn && bIn) {
          current.push(edgePt);
          chunks.push(current);
          current = [];
        } else if (aIn && !bIn) {
          current = [edgePt, b];
        }
      } else if (hits.length === 2) {
        // Segment crosses straight through the eraser circle (outside -> inside -> outside)
        const [t1, t2] = hits;
        const enterPt: StrokePoint = {
          x: lerp(a.x, b.x, t1),
          y: lerp(a.y, b.y, t1),
          pressure: lerp(a.pressure, b.pressure, t1),
        };
        const exitPt: StrokePoint = {
          x: lerp(a.x, b.x, t2),
          y: lerp(a.y, b.y, t2),
          pressure: lerp(a.pressure, b.pressure, t2),
        };
        current.push(enterPt);
        chunks.push(current);
        current = [exitPt, b];
      }
    }

    if (current.length > 0) {
      chunks.push(current);
    }

    chunks.forEach((chunk, idx) => {
      if (chunk.length >= 2) {
        result.push({
          ...stroke,
          id: idx === 0 && chunks.length === 1 ? stroke.id : idFactory(),
          points: chunk,
          isShape: false,
          shapeType: undefined,
        });
      }
    });
  }

  return { strokes: changed ? result : strokes, changed };
}

/**
 * Ray-casting point-in-polygon check for Lasso selection.
 */
export function isPointInPolygon(point: Vec2, polygon: Vec2[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isStrokeInLasso(
  stroke: Stroke,
  polygon: Vec2[],
  polygonBounds?: BoundingBox
): boolean {
  if (stroke.locked || polygon.length < 3 || stroke.points.length === 0) return false;
  const pBounds = polygonBounds ?? getPointsBounds(polygon);
  if (!boundsOverlap(getStrokeBoundsCached(stroke), pBounds)) {
    return false;
  }
  let insideCount = 0;
  const step = Math.max(1, Math.floor(stroke.points.length / 20));
  let sampled = 0;
  for (let i = 0; i < stroke.points.length; i += step) {
    sampled++;
    if (isPointInPolygon(stroke.points[i], polygon)) {
      insideCount++;
    }
  }
  return insideCount / Math.max(1, sampled) >= 0.45;
}

export function isImageInLasso(image: PageImage, polygon: Vec2[]): boolean {
  if (image.locked || polygon.length < 3) return false;
  const center = { x: image.x + image.width * 0.5, y: image.y + image.height * 0.5 };
  if (isPointInPolygon(center, polygon)) return true;
  const corners: Vec2[] = [
    { x: image.x, y: image.y },
    { x: image.x + image.width, y: image.y },
    { x: image.x + image.width, y: image.y + image.height },
    { x: image.x, y: image.y + image.height },
  ];
  return corners.some((c) => isPointInPolygon(c, polygon));
}

export function translateStroke(stroke: Stroke, dx: number, dy: number): Stroke {
  return {
    ...stroke,
    points: stroke.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
  };
}

export function transformStroke(
  stroke: Stroke,
  origin: Vec2,
  scaleX: number,
  scaleY: number,
  rotationRad: number
): Stroke {
  const cos = Math.cos(rotationRad);
  const sin = Math.sin(rotationRad);
  return {
    ...stroke,
    points: stroke.points.map((p) => {
      const sx = (p.x - origin.x) * scaleX;
      const sy = (p.y - origin.y) * scaleY;
      return {
        ...p,
        x: origin.x + sx * cos - sy * sin,
        y: origin.y + sx * sin + sy * cos,
      };
    }),
  };
}
