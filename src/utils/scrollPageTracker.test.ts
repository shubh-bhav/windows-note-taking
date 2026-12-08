import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectNearPageIds,
  findCenteredPageId,
  isPageNearViewport,
} from './scrollPageTracker';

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

test('collectNearPageIds includes visible and margin-adjacent pages only', () => {
  const rects = [
    { pageId: 'p1', top: -2400, bottom: -1400 },
    { pageId: 'p2', top: -1000, bottom: -50 },
    { pageId: 'p3', top: 0, bottom: 900 },
    { pageId: 'p4', top: 940, bottom: 1840 },
    { pageId: 'p5', top: 2200, bottom: 3100 },
  ];

  const near = collectNearPageIds(rects, 0, 800, 1200);
  assert.equal(near.has('p1'), false);
  assert.equal(near.has('p2'), true);
  assert.equal(near.has('p3'), true);
  assert.equal(near.has('p4'), true);
  assert.equal(near.has('p5'), false);
});

test('isPageNearViewport always keeps active and adjacent pages rendered', () => {
  const near = new Set<string>(['p2']);
  // Active page is index 1 (p2). Previous (0) and next 2 pages (2, 3) stay near even if IntersectionObserver missed them.
  assert.equal(
    isPageNearViewport({
      pageId: 'p1',
      pageIndex: 0,
      activePageIndex: 1,
      nearPageIds: near,
      hasIntersectionObserver: true,
    }),
    true
  );
  assert.equal(
    isPageNearViewport({
      pageId: 'p3',
      pageIndex: 2,
      activePageIndex: 1,
      nearPageIds: near,
      hasIntersectionObserver: true,
    }),
    true
  );
  assert.equal(
    isPageNearViewport({
      pageId: 'p4',
      pageIndex: 3,
      activePageIndex: 1,
      nearPageIds: near,
      hasIntersectionObserver: true,
    }),
    true
  );
  assert.equal(
    isPageNearViewport({
      pageId: 'p6',
      pageIndex: 5,
      activePageIndex: 1,
      nearPageIds: near,
      hasIntersectionObserver: true,
    }),
    false
  );
});

