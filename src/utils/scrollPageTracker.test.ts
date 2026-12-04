import test from 'node:test';
import assert from 'node:assert/strict';
import { findCenteredPageId } from './scrollPageTracker';

test('findCenteredPageId selects the page spanning viewport center', () => {
  const rects = [
    { pageId: 'p1', top: -700, bottom: 200 },
    { pageId: 'p2', top: 240, bottom: 1140 },
    { pageId: 'p3', top: 1180, bottom: 2080 },
  ];

  // Viewport [0, 800] -> mid = 400 -> inside p2 [240, 1140]
  assert.equal(findCenteredPageId(rects, 0, 800), 'p2');
});

test('findCenteredPageId picks closest visible midpoint when center falls in gap between pages', () => {
  const rects = [
    { pageId: 'p1', top: -100, bottom: 380 }, // mid = 140 (dist to 400 = 260)
    { pageId: 'p2', top: 420, bottom: 900 },  // mid = 660 (dist to 400 = 260), or shifted closer:
  ];
  const closerBottom = [
    { pageId: 'p1', top: -300, bottom: 380 }, // mid = 40 (dist = 360)
    { pageId: 'p2', top: 420, bottom: 720 },  // mid = 570 (dist = 170)
  ];
  assert.equal(findCenteredPageId(closerBottom, 0, 800), 'p2');
  assert.ok(findCenteredPageId(rects, 0, 800));
  assert.equal(findCenteredPageId([], 0, 800), null);
});
