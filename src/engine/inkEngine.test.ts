import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAppendIncrementalStroke,
  drawLiveStrokeOnCanvas,
  eraseStrokesByStroke,
  eraseStrokesPrecision,
  generateStrokeOutline,
  getStrokeBoundsCached,
  isImageInLasso,
  isStrokeInLasso,
  recognizeShape,
  resamplePoints,
  strokePointsToSvgPath,
  strokeToSvgPath,
  transformStroke,
} from './inkEngine';
import { PageImage, Stroke, StrokePoint } from '../types/notebook';

function makeStroke(points: StrokePoint[], overrides: Partial<Stroke> = {}): Stroke {
  return {
    id: 's1',
    tool: 'fountain',
    color: '#ffffff',
    widthMm: 1.5,
    opacity: 1,
    points,
    createdAt: 1,
    ...overrides,
  };
}

test('generates variable-width SVG outline for fountain pen strokes', () => {
  const stroke = makeStroke([
    { x: 10, y: 10, pressure: 0.2 },
    { x: 40, y: 12, pressure: 0.6 },
    { x: 80, y: 18, pressure: 0.9 },
    { x: 120, y: 20, pressure: 0.3 },
  ]);
  const outline = generateStrokeOutline(stroke);
  assert.ok(outline.length > 8);
  const path = strokeToSvgPath(stroke);
  assert.ok(path.startsWith('M '));
  assert.ok(path.endsWith('Z'));
});

test('recognizes straight line for both pen and highlighter', () => {
  const pts: StrokePoint[] = Array.from({ length: 12 }, (_, i) => ({
    x: 50 + i * 20,
    y: 100 + (i % 2 === 0 ? 1 : -1),
    pressure: 0.5,
  }));

  const penShape = recognizeShape(pts, 'fountain');
  assert.equal(penShape?.shapeType, 'line');
  assert.equal(penShape?.points.length, 2);

  const hlShape = recognizeShape(pts, 'highlighter');
  assert.equal(hlShape?.shapeType, 'line');
});

test('recognizes circle from rough circular stroke', () => {
  const pts: StrokePoint[] = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 35) * Math.PI * 2;
    return {
      x: 200 + Math.cos(a) * 60 + (i % 3 === 0 ? 2 : -1),
      y: 200 + Math.sin(a) * 60,
      pressure: 0.6,
    };
  });
  const shape = recognizeShape(pts, 'ballpoint');
  assert.equal(shape?.shapeType, 'circle');
  assert.ok((shape?.points.length ?? 0) > 20);
});

test('recognizes rectangle from rough box stroke', () => {
  const pts: StrokePoint[] = [
    { x: 100, y: 100, pressure: 0.5 },
    { x: 150, y: 101, pressure: 0.5 },
    { x: 220, y: 100, pressure: 0.5 },
    { x: 221, y: 140, pressure: 0.5 },
    { x: 220, y: 190, pressure: 0.5 },
    { x: 160, y: 191, pressure: 0.5 },
    { x: 100, y: 190, pressure: 0.5 },
    { x: 99, y: 145, pressure: 0.5 },
    { x: 101, y: 102, pressure: 0.5 },
  ];
  const shape = recognizeShape(pts, 'fountain');
  assert.equal(shape?.shapeType, 'rectangle');
  assert.equal(shape?.points.length, 5);
});

test('recognizes triangle from 3-corner closed stroke', () => {
  const pts: StrokePoint[] = [
    { x: 150, y: 80, pressure: 0.5 },
    { x: 180, y: 130, pressure: 0.5 },
    { x: 210, y: 180, pressure: 0.5 },
    { x: 150, y: 181, pressure: 0.5 },
    { x: 90, y: 180, pressure: 0.5 },
    { x: 120, y: 130, pressure: 0.5 },
    { x: 151, y: 82, pressure: 0.5 },
  ];
  const shape = recognizeShape(pts, 'fountain');
  assert.equal(shape?.shapeType, 'triangle');
  assert.equal(shape?.points.length, 4);
});

test('recognizes arrow when straight stroke ends with barb turn', () => {
  const pts: StrokePoint[] = [
    { x: 50, y: 200, pressure: 0.6 },
    { x: 90, y: 200, pressure: 0.6 },
    { x: 130, y: 200, pressure: 0.6 },
    { x: 170, y: 200, pressure: 0.6 },
    { x: 210, y: 200, pressure: 0.6 },
    { x: 190, y: 185, pressure: 0.6 },
  ];
  const shape = recognizeShape(pts, 'fountain');
  assert.equal(shape?.shapeType, 'arrow');
  assert.equal(shape?.points.length, 5);
});

test('precision eraser splits a stroke cleanly into two surviving segments', () => {
  const horizontal = makeStroke([
    { x: 0, y: 100, pressure: 0.5 },
    { x: 100, y: 100, pressure: 0.5 },
    { x: 200, y: 100, pressure: 0.5 },
  ]);
  let idCounter = 0;
  const { strokes, changed } = eraseStrokesPrecision(
    [horizontal],
    100,
    100,
    20,
    false,
    () => `split-${++idCounter}`
  );
  assert.equal(changed, true);
  assert.equal(strokes.length, 2);
  assert.ok(strokes[0].points[strokes[0].points.length - 1].x < 85);
  assert.ok(strokes[1].points[0].x > 115);
});

test('stroke eraser respects highlighter-only mode', () => {
  const ink = makeStroke(
    [
      { x: 50, y: 50, pressure: 0.5 },
      { x: 100, y: 50, pressure: 0.5 },
    ],
    { id: 'ink', tool: 'fountain' }
  );
  const hl = makeStroke(
    [
      { x: 50, y: 50, pressure: 0.5 },
      { x: 100, y: 50, pressure: 0.5 },
    ],
    { id: 'hl', tool: 'highlighter' }
  );

  const res = eraseStrokesByStroke([ink, hl], 75, 50, 15, true);
  assert.equal(res.changed, true);
  assert.equal(res.strokes.length, 1);
  assert.equal(res.strokes[0].id, 'ink');
});

test('lasso selection hits strokes and images inside polygon and transforms strokes', () => {
  const poly = [
    { x: 0, y: 0 },
    { x: 120, y: 0 },
    { x: 120, y: 120 },
    { x: 0, y: 120 },
  ];
  const insideStroke = makeStroke([
    { x: 20, y: 20, pressure: 0.5 },
    { x: 80, y: 80, pressure: 0.5 },
  ]);
  const outsideStroke = makeStroke([
    { x: 200, y: 200, pressure: 0.5 },
    { x: 250, y: 250, pressure: 0.5 },
  ]);
  assert.equal(isStrokeInLasso(insideStroke, poly), true);
  assert.equal(isStrokeInLasso(outsideStroke, poly), false);

  const img: PageImage = {
    id: 'img1',
    dataUrl: 'data:image/png;base64,',
    x: 40,
    y: 40,
    width: 40,
    height: 40,
    naturalWidth: 100,
    naturalHeight: 100,
    rotation: 0,
    aspectLocked: true,
    zIndex: 1,
  };
  assert.equal(isImageInLasso(img, poly), true);

  const scaled = transformStroke(insideStroke, { x: 20, y: 20 }, 2, 2, 0);
  assert.equal(scaled.points[1].x, 140);
  assert.equal(scaled.points[1].y, 140);
});

test('caches immutable stroke SVG paths cleanly and generates live vector parity', () => {
  const pts: StrokePoint[] = [
    { x: 10, y: 10, pressure: 0.3, t: 0 },
    { x: 30, y: 25, pressure: 0.8, t: 16 },
    { x: 55, y: 40, pressure: 0.5, t: 32 },
  ];
  const s = makeStroke(pts);
  const p1 = strokeToSvgPath(s);
  const p2 = strokeToSvgPath(s);
  assert.equal(p1, p2);
  assert.ok(p1.length > 10);

  const liveComplete = strokePointsToSvgPath(pts, 'fountain', 1.5, true);
  assert.equal(liveComplete, p1);
  const liveMid = strokePointsToSvgPath(pts, 'fountain', 1.5, false);
  assert.ok(liveMid.startsWith('M ') && liveMid.endsWith('Z'));
});

test('sharp cursive turns produce finite, smooth rounded vector outlines', () => {
  const sharpTurn = makeStroke([
    { x: 20, y: 20, pressure: 0.5, t: 0 },
    { x: 60, y: 90, pressure: 0.7, t: 16 },
    { x: 95, y: 22, pressure: 0.4, t: 32 },
    { x: 130, y: 92, pressure: 0.65, t: 48 },
  ]);
  const outline = generateStrokeOutline(sharpTurn);
  assert.ok(outline.length > 20);
  for (const pt of outline) {
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
  }
});

test('0.6mm fine nib produces crisp, finely bounded vector outline', () => {
  const fineStroke = makeStroke(
    [
      { x: 40, y: 40, pressure: 0.25, t: 0 },
      { x: 75, y: 44, pressure: 0.65, t: 16 },
      { x: 115, y: 40, pressure: 0.3, t: 32 },
    ],
    { widthMm: 0.6 }
  );
  const outline = generateStrokeOutline(fineStroke);
  assert.ok(outline.length > 12);
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of outline) {
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  // Fine 0.6mm stroke vertical thickness should remain tight (< 10px)
  assert.ok(maxY - minY < 10);
});

test('fast sparse handwriting loops preserve curve height and avoid centripetal overshoots', () => {
  // Simulates a fast cursive "e" loop sampled at coarse intervals (14-22px apart)
  const fastLoop: StrokePoint[] = [
    { x: 100, y: 120, pressure: 0.5, t: 0 },
    { x: 118, y: 112, pressure: 0.55, t: 4 },
    { x: 124, y: 96, pressure: 0.6, t: 8 },
    { x: 108, y: 88, pressure: 0.55, t: 12 },
    { x: 96, y: 104, pressure: 0.6, t: 16 },
    { x: 104, y: 124, pressure: 0.6, t: 20 },
    { x: 126, y: 122, pressure: 0.5, t: 24 },
  ];

  const resampled = resamplePoints(fastLoop, 2.6, 0.44, true);
  assert.ok(resampled.length > 20);

  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  for (const pt of resampled) {
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
  }

  // Loop height (originally 36px from y=88 to y=124) must not collapse inward or overshoot wildly
  const height = maxY - minY;
  assert.ok(height >= 33 && height <= 42, `expected preserved loop height ~36px, got ${height}`);
  assert.ok(minX >= 90 && maxX <= 132, `unexpected horizontal overshoot: [${minX}, ${maxX}]`);

  // Short->long->short uneven chord spacing should stay strictly finite and bounded
  const uneven = makeStroke([
    { x: 50, y: 50, pressure: 0.5, t: 0 },
    { x: 52, y: 51, pressure: 0.55, t: 4 },
    { x: 90, y: 95, pressure: 0.7, t: 10 },
    { x: 93, y: 96, pressure: 0.6, t: 14 },
  ]);
  const outline = generateStrokeOutline(uneven);
  assert.ok(outline.length > 16);
  for (const pt of outline) {
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
    assert.ok(pt.x >= 40 && pt.x <= 105 && pt.y >= 40 && pt.y <= 108);
  }
});

test('canAppendIncrementalStroke detects single-stroke append vs mutation/erase/reorder', () => {
  const s1 = makeStroke([{ x: 0, y: 0, pressure: 0.5 }, { x: 10, y: 10, pressure: 0.5 }], { id: 'a' });
  const s2 = makeStroke([{ x: 20, y: 20, pressure: 0.5 }, { x: 30, y: 30, pressure: 0.5 }], { id: 'b' });
  const s3 = makeStroke([{ x: 40, y: 40, pressure: 0.5 }, { x: 50, y: 50, pressure: 0.5 }], { id: 'c' });

  assert.equal(canAppendIncrementalStroke([s1], [s1, s2]), true);
  assert.equal(canAppendIncrementalStroke([], [s1]), true);
  assert.equal(canAppendIncrementalStroke([s1, s2], [s1, s2]), false);
  assert.equal(canAppendIncrementalStroke([s1, s2], [s1]), false);
  assert.equal(canAppendIncrementalStroke([s1, s2], [{ ...s1 }, s2, s3]), false);
});

test('drawLiveStrokeOnCanvas traces quadratic outline directly and returns dirty bounds', () => {
  const ops: string[] = [];
  const mockCtx = {
    globalAlpha: 1,
    fillStyle: '',
    beginPath: () => ops.push('beginPath'),
    moveTo: () => ops.push('moveTo'),
    quadraticCurveTo: () => ops.push('quadraticCurveTo'),
    closePath: () => ops.push('closePath'),
    fill: () => ops.push('fill'),
  } as unknown as CanvasRenderingContext2D;

  const pts: StrokePoint[] = [
    { x: 20, y: 30, pressure: 0.5, t: 0 },
    { x: 45, y: 40, pressure: 0.7, t: 8 },
    { x: 75, y: 35, pressure: 0.6, t: 16 },
  ];
  const bounds = drawLiveStrokeOnCanvas(mockCtx, pts, 'fountain', 1.2, '#22d3ee', 0.9);
  assert.ok(bounds !== null);
  assert.ok(bounds.x < 20 && bounds.width > 55);
  assert.ok(bounds.y < 30 && bounds.height > 10);
  assert.equal(ops[0], 'beginPath');
  assert.equal(ops[1], 'moveTo');
  assert.ok(ops.includes('quadraticCurveTo'));
  assert.equal(ops[ops.length - 1], 'fill');
  assert.equal(mockCtx.globalAlpha, 1);
});

test('caches immutable stroke bounds and preserves array reference on empty eraser sweeps', () => {
  const s1 = makeStroke([
    { x: 40, y: 40, pressure: 0.5 },
    { x: 100, y: 80, pressure: 0.6 },
  ]);
  const s2 = makeStroke(
    [
      { x: 500, y: 500, pressure: 0.5 },
      { x: 580, y: 560, pressure: 0.6 },
    ],
    { id: 's2' }
  );
  const input = [s1, s2];

  const b1 = getStrokeBoundsCached(s1);
  const b2 = getStrokeBoundsCached(s1);
  assert.equal(b1, b2);
  assert.ok(b1.x < 40 && b1.x + b1.width > 100);

  const missStroke = eraseStrokesByStroke(input, 300, 300, 16, false);
  assert.equal(missStroke.changed, false);
  assert.equal(missStroke.strokes, input);

  const missPrecision = eraseStrokesPrecision(input, 300, 300, 16, false, () => 'unused');
  assert.equal(missPrecision.changed, false);
  assert.equal(missPrecision.strokes, input);

  const hit = eraseStrokesByStroke(input, 70, 60, 20, false);
  assert.equal(hit.changed, true);
  assert.equal(hit.strokes.length, 1);
  assert.equal(hit.strokes[0].id, 's2');
});

test('locked shapes and images are protected from erasers and lasso selection', () => {
  const lockedShape = makeStroke(
    [
      { x: 40, y: 40, pressure: 0.5 },
      { x: 100, y: 40, pressure: 0.5 },
      { x: 100, y: 100, pressure: 0.5 },
      { x: 40, y: 100, pressure: 0.5 },
      { x: 40, y: 40, pressure: 0.5 },
    ],
    { id: 'locked-rect', isShape: true, shapeType: 'rectangle', locked: true }
  );

  const eraseStrokeRes = eraseStrokesByStroke([lockedShape], 70, 40, 20, false);
  assert.equal(eraseStrokeRes.changed, false);
  assert.equal(eraseStrokeRes.strokes.length, 1);

  const erasePrecisionRes = eraseStrokesPrecision([lockedShape], 70, 40, 20, false, () => 'sp');
  assert.equal(erasePrecisionRes.changed, false);
  assert.equal(erasePrecisionRes.strokes.length, 1);

  const poly = [
    { x: 0, y: 0 },
    { x: 150, y: 0 },
    { x: 150, y: 150 },
    { x: 0, y: 150 },
  ];
  assert.equal(isStrokeInLasso(lockedShape, poly), false);

  const lockedImg: PageImage = {
    id: 'img-locked',
    dataUrl: 'data:image/png;base64,',
    x: 20,
    y: 20,
    width: 60,
    height: 60,
    naturalWidth: 100,
    naturalHeight: 100,
    rotation: 0,
    aspectLocked: true,
    locked: true,
    zIndex: 1,
  };
  assert.equal(isImageInLasso(lockedImg, poly), false);
});

