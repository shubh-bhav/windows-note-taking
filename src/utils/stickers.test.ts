import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILT_IN_STAMPS,
  CustomSticker,
  MAX_CUSTOM_STICKERS,
  addCustomSticker,
  computeLassoStickerBounds,
  computeStickerPlacement,
  deleteCustomSticker,
  filterBuiltInStamps,
  filterCustomStickers,
  normalizeCustomStickers,
} from './stickers';
import { NotePage, SelectionState } from '../types/notebook';

function makeSticker(id: string, label = 'Test Sticker'): CustomSticker {
  return {
    id,
    label,
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    width: 120,
    height: 80,
    naturalWidth: 240,
    naturalHeight: 160,
    createdAt: 1700000000000,
  };
}

test('built-in stamps cover study, planner, and diagrams with valid SVGs', () => {
  const categories = new Set(BUILT_IN_STAMPS.map((s) => s.category));
  assert.ok(categories.has('study'));
  assert.ok(categories.has('planner'));
  assert.ok(categories.has('diagrams'));
  for (const stamp of BUILT_IN_STAMPS) {
    assert.ok(stamp.width > 0 && stamp.height > 0);
    assert.ok(stamp.svg.startsWith('<svg') && stamp.svg.includes('</svg>'));
  }
});

test('normalizeCustomStickers filters malformed entries and enforces cap', () => {
  const valid = makeSticker('stk-1', 'Arrow');
  const badUrl = { ...makeSticker('stk-2'), dataUrl: 'https://example.com/evil.png' };
  const duplicate = makeSticker('stk-1', 'Duplicate');
  const normalized = normalizeCustomStickers([null, 'bad', valid, badUrl, duplicate]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].id, 'stk-1');
  assert.equal(normalized[0].label, 'Arrow');
});

test('addCustomSticker prepends, deduplicates, and respects MAX_CUSTOM_STICKERS', () => {
  let list: CustomSticker[] = [];
  for (let i = 0; i < MAX_CUSTOM_STICKERS + 5; i++) {
    list = addCustomSticker(list, makeSticker(`stk-${i}`, `Sticker ${i}`));
  }
  assert.equal(list.length, MAX_CUSTOM_STICKERS);
  assert.equal(list[0].id, `stk-${MAX_CUSTOM_STICKERS + 4}`);

  // Re-adding an existing ID moves it to front without growing length
  list = addCustomSticker(list, makeSticker('stk-10', 'Updated 10'));
  assert.equal(list.length, MAX_CUSTOM_STICKERS);
  assert.equal(list[0].id, 'stk-10');
  assert.equal(list[0].label, 'Updated 10');

  const afterDelete = deleteCustomSticker(list, 'stk-10');
  assert.equal(afterDelete.length, MAX_CUSTOM_STICKERS - 1);
  assert.equal(afterDelete.some((s) => s.id === 'stk-10'), false);
});

test('filterBuiltInStamps and filterCustomStickers respect category and search query', () => {
  const studyResults = filterBuiltInStamps(BUILT_IN_STAMPS, 'study', '');
  assert.ok(studyResults.length > 0);
  assert.ok(studyResults.every((s) => s.category === 'study'));

  assert.equal(filterBuiltInStamps(BUILT_IN_STAMPS, 'custom', '').length, 0);

  const formulaSearch = filterBuiltInStamps(BUILT_IN_STAMPS, 'all', 'formula');
  assert.equal(formulaSearch.length, 1);
  assert.equal(formulaSearch[0].id, 'stamp-formula');

  const customList = [makeSticker('c1', 'Biology Cell'), makeSticker('c2', 'Physics Wave')];
  assert.equal(filterCustomStickers(customList, 'study', '').length, 0);
  assert.equal(filterCustomStickers(customList, 'custom', 'bio').length, 1);
});

test('computeStickerPlacement centers and clamps within page bounds', () => {
  const placed = computeStickerPlacement(816, 1056, 400, 200, { x: 810, y: 10 }, 200);
  assert.equal(placed.width, 200);
  assert.equal(placed.height, 100);
  assert.ok(placed.x >= 16 && placed.x + placed.width <= 800);
  assert.ok(placed.y >= 16 && placed.y + placed.height <= 1040);
});

test('computeLassoStickerBounds encompasses selected strokes and images with padding', () => {
  const page: NotePage = {
    id: 'p1',
    width: 816,
    height: 1056,
    template: 'blank',
    theme: 'pitch-black',
    strokes: [
      {
        id: 's1',
        tool: 'fountain',
        color: '#ffffff',
        widthMm: 1.5,
        opacity: 1,
        createdAt: 1,
        points: [
          { x: 100, y: 120, pressure: 0.5 },
          { x: 160, y: 180, pressure: 0.5 },
        ],
      },
    ],
    images: [
      {
        id: 'im1',
        dataUrl: 'data:image/png;base64,AA==',
        x: 200,
        y: 140,
        width: 50,
        height: 40,
        naturalWidth: 100,
        naturalHeight: 80,
        rotation: 0,
        aspectLocked: true,
        zIndex: 1,
      },
    ],
  };

  const sel: SelectionState = {
    pageId: 'p1',
    strokeIds: ['s1'],
    imageIds: ['im1'],
    bounds: { x: 100, y: 120, width: 150, height: 60 },
  };

  const bounds = computeLassoStickerBounds(page, sel, 10);
  assert.ok(bounds);
  assert.ok(bounds.x < 100);
  assert.ok(bounds.y < 120);
  assert.ok(bounds.x + bounds.width >= 260);
  assert.ok(bounds.y + bounds.height >= 190);
});
