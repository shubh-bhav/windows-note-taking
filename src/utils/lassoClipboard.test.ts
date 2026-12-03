import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NotePage, SelectionState } from '../types/notebook';
import { buildLassoClipboardPayload, materializePastedLasso } from './lassoClipboard';

function makePage(id = 'p1'): NotePage {
  return {
    id,
    width: 816,
    height: 1056,
    template: 'dotted',
    theme: 'pitch-black',
    strokes: [
      {
        id: 'st-1',
        tool: 'fountain',
        color: '#22d3ee',
        widthMm: 1.2,
        opacity: 1,
        points: [
          { x: 100, y: 100, pressure: 0.5 },
          { x: 160, y: 140, pressure: 0.6 },
        ],
        createdAt: 1000,
      },
      {
        id: 'st-2',
        tool: 'ballpoint',
        color: '#ffffff',
        widthMm: 1.0,
        opacity: 1,
        points: [
          { x: 400, y: 400, pressure: 0.5 },
          { x: 420, y: 420, pressure: 0.5 },
        ],
        createdAt: 1001,
      },
    ],
    images: [
      {
        id: 'img-1',
        dataUrl: 'data:image/png;base64,AA==',
        x: 110,
        y: 110,
        width: 40,
        height: 40,
        naturalWidth: 40,
        naturalHeight: 40,
        rotation: 0,
        aspectLocked: true,
        zIndex: 1,
      },
    ],
  };
}

describe('lassoClipboard', () => {
  it('snapshots selected strokes and images cleanly without mutating originals', () => {
    const page = makePage();
    const sel: SelectionState = {
      pageId: 'p1',
      strokeIds: ['st-1'],
      imageIds: ['img-1'],
      bounds: { x: 100, y: 100, width: 60, height: 50 },
    };

    const payload = buildLassoClipboardPayload(page, sel);
    assert.ok(payload);
    assert.equal(payload.strokes.length, 1);
    assert.equal(payload.images.length, 1);

    // Mutate original page and verify clipboard payload remains independent
    page.strokes[0].points[0].x = 999;
    page.images[0].x = 999;
    assert.equal(payload.strokes[0].points[0].x, 100);
    assert.equal(payload.images[0].x, 110);
  });

  it('pastes centered around right-click target point with fresh IDs and updated selection bounds', () => {
    const page1 = makePage('p1');
    const page2 = makePage('p2');
    const sel: SelectionState = {
      pageId: 'p1',
      strokeIds: ['st-1'],
      imageIds: ['img-1'],
      bounds: { x: 100, y: 100, width: 60, height: 50 },
    };

    const payload = buildLassoClipboardPayload(page1, sel);
    assert.ok(payload);

    let seq = 0;
    const result = materializePastedLasso(
      payload,
      page2,
      { x: 500, y: 400 },
      (prefix) => `${prefix}-new-${++seq}`
    );

    assert.equal(result.strokes.length, 1);
    assert.equal(result.images.length, 1);
    assert.notEqual(result.strokes[0].id, 'st-1');
    assert.notEqual(result.images[0].id, 'img-1');
    assert.equal(result.nextSelection.pageId, 'p2');
    // Bounds center (130, 125) shifted to (500, 400) => dx = 370, dy = 275
    assert.equal(result.nextSelection.bounds.x, 470);
    assert.equal(result.nextSelection.bounds.y, 375);
    assert.equal(result.strokes[0].points[0].x, 470);
    assert.equal(result.strokes[0].points[0].y, 375);
    assert.equal(result.images[0].x, 480);
    assert.equal(result.images[0].y, 385);
    assert.equal(result.images[0].zIndex, 2);
  });

  it('clamps pasted selection inside page boundaries when pasted near edges', () => {
    const page = makePage('p1');
    const sel: SelectionState = {
      pageId: 'p1',
      strokeIds: ['st-1'],
      imageIds: [],
      bounds: { x: 100, y: 100, width: 60, height: 50 },
    };
    const payload = buildLassoClipboardPayload(page, sel)!;
    const result = materializePastedLasso(payload, page, { x: 812, y: 1052 });
    assert.ok(result.nextSelection.bounds.x + result.nextSelection.bounds.width <= page.width - 8 + 0.01);
    assert.ok(result.nextSelection.bounds.y + result.nextSelection.bounds.height <= page.height - 8 + 0.01);
  });
});
