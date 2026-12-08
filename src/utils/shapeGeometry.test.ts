import test from 'node:test';
import assert from 'node:assert/strict';
import { Stroke } from '../types/notebook';
import { buildShapePresetPoints } from './studioLogic';
import {
  findTopShapeAtPoint,
  getShapeLocalFrame,
  getStrokeDashArray,
  hitTestShape,
  isClosedShapeKind,
  moveShapeEndpoint,
  resizeShapeStroke,
  rotateShapeStroke,
} from './shapeGeometry';

function makeRectShape(overrides: Partial<Stroke> = {}): Stroke {
  return {
    id: 'shape-1',
    tool: 'ballpoint',
    color: '#0f172a',
    widthMm: 1.5,
    opacity: 1,
    points: buildShapePresetPoints(
      'rectangle',
      { x: 100, y: 100, pressure: 0.5 },
      { x: 260, y: 200, pressure: 0.5 }
    ),
    isShape: true,
    shapeType: 'rectangle',
    createdAt: 1,
    ...overrides,
  };
}

test('isClosedShapeKind distinguishes closed polygons from open lines and arrows', () => {
  assert.equal(isClosedShapeKind('rectangle'), true);
  assert.equal(isClosedShapeKind('circle'), true);
  assert.equal(isClosedShapeKind('triangle'), true);
  assert.equal(isClosedShapeKind('diamond'), true);
  assert.equal(isClosedShapeKind('star'), true);
  assert.equal(isClosedShapeKind('line'), false);
  assert.equal(isClosedShapeKind('arrow'), false);
  assert.equal(isClosedShapeKind('axes'), false);
});

test('hitTestShape detects border clicks and interior clicks on filled shapes only', () => {
  const unfilled = makeRectShape();
  assert.equal(hitTestShape(unfilled, { x: 100, y: 150 }, 10), true);
  assert.equal(hitTestShape(unfilled, { x: 180, y: 150 }, 10), false);

  const filled = makeRectShape({ fillColor: '#38bdf8', fillOpacity: 0.3 });
  assert.equal(hitTestShape(filled, { x: 180, y: 150 }, 10), true);
});

test('findTopShapeAtPoint picks topmost overlapping shape and ignores freehand strokes', () => {
  const freehand: Stroke = {
    id: 'free-1',
    tool: 'fountain',
    color: '#000',
    widthMm: 1.5,
    opacity: 1,
    points: [
      { x: 100, y: 100, pressure: 0.5 },
      { x: 260, y: 100, pressure: 0.5 },
    ],
    createdAt: 1,
  };
  const bottom = makeRectShape({ id: 'bottom-rect', fillColor: '#f59e0b', fillOpacity: 0.2 });
  const top = makeRectShape({ id: 'top-rect', fillColor: '#10b981', fillOpacity: 0.2 });

  const hit = findTopShapeAtPoint([bottom, top, freehand], { x: 180, y: 150 }, 10);
  assert.equal(hit?.id, 'top-rect');
});

test('resizeShapeStroke scales shape bounds and preserves local geometry under rotation', () => {
  const rect = makeRectShape();
  const rotated = rotateShapeStroke(rect, { x: 180, y: 150 }, 90);
  assert.equal(rotated.rotationDeg, 90);

  const frame = getShapeLocalFrame(rotated);
  const resized = resizeShapeStroke(rotated, frame, 'se', 40, 20, false);
  const nextFrame = getShapeLocalFrame(resized);
  // Under 90deg clockwise rotation, local +width tracks world +dy and local +height tracks -worldDx
  assert.ok(nextFrame.box.width > frame.box.width);
  assert.equal(resized.rotationDeg, 90);
});

test('moveShapeEndpoint updates arrow wing geometry cleanly', () => {
  const arrow: Stroke = {
    id: 'arr-1',
    tool: 'ballpoint',
    color: '#0f172a',
    widthMm: 1.5,
    opacity: 1,
    points: buildShapePresetPoints(
      'arrow',
      { x: 50, y: 50, pressure: 0.5 },
      { x: 150, y: 50, pressure: 0.5 }
    ),
    isShape: true,
    shapeType: 'arrow',
    createdAt: 1,
  };
  const moved = moveShapeEndpoint(arrow, 'end', { x: 200, y: 120 });
  assert.equal(moved.points.length, 5);
  assert.equal(moved.points[0].x, 50);
  assert.equal(moved.points[1].x, 200);
  assert.equal(moved.points[1].y, 120);
});

test('getStrokeDashArray returns empty for solid and scaled patterns for dashed and dotted', () => {
  assert.deepEqual(getStrokeDashArray('solid', 1.5), []);
  const dashed = getStrokeDashArray('dashed', 2);
  const dotted = getStrokeDashArray('dotted', 2);
  assert.equal(dashed.length, 2);
  assert.ok(dashed[0] > dashed[1]);
  assert.equal(dotted.length, 2);
  assert.ok(dotted[0] < 1);
});
