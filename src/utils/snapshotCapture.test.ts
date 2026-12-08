import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampSnapshotCropRect,
  computeSnapshotOutputSize,
  formatSnapshotDimensions,
  isValidSnapshotCrop,
  normalizeDragCropRect,
} from './snapshotCapture';

test('normalizeDragCropRect handles reversed drags and clamps to page bounds', () => {
  const rect = normalizeDragCropRect({ x: 320, y: 400 }, { x: -25, y: 120 }, 816, 1056);
  assert.deepEqual(rect, {
    x: 0,
    y: 120,
    width: 320,
    height: 280,
  });
});

test('clampSnapshotCropRect clips overflowing crops strictly inside the page', () => {
  const rect = clampSnapshotCropRect({ x: 700, y: 950, width: 250, height: 200 }, 816, 1056);
  assert.deepEqual(rect, {
    x: 700,
    y: 950,
    width: 116,
    height: 106,
  });
});

test('isValidSnapshotCrop rejects tiny micro-clicks and accepts deliberate crops', () => {
  assert.equal(isValidSnapshotCrop({ x: 10, y: 10, width: 8, height: 24 }), false);
  assert.equal(isValidSnapshotCrop({ x: 10, y: 10, width: 40, height: 9 }), false);
  assert.equal(isValidSnapshotCrop({ x: 10, y: 10, width: 12, height: 12 }), true);
});

test('computeSnapshotOutputSize scales by 2x density and caps huge regions cleanly', () => {
  const standard = computeSnapshotOutputSize({ x: 0, y: 0, width: 200, height: 150 }, 2);
  assert.deepEqual(standard, { width: 400, height: 300, scale: 2 });

  const huge = computeSnapshotOutputSize({ x: 0, y: 0, width: 2000, height: 1000 }, 2, 3200);
  assert.equal(huge.width, 3200);
  assert.equal(huge.height, 1600);
  assert.equal(huge.scale, 1.6);
});

test('formatSnapshotDimensions formats integer dimensions cleanly', () => {
  assert.equal(formatSnapshotDimensions({ x: 12.2, y: 8.7, width: 245.6, height: 118.2 }), '246 × 118 px');
});
