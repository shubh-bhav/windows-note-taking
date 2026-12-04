import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LruThumbnailCache,
  buildPageThumbnailSignature,
  filterOverviewPages,
} from './thumbnailCache';
import { NotePage, Stroke } from '../types/notebook';

function makeStroke(id: string, color = '#22d3ee'): Stroke {
  return {
    id,
    tool: 'fountain',
    color,
    widthMm: 1.0,
    opacity: 1.0,
    points: [
      { x: 10, y: 10, pressure: 0.5 },
      { x: 30, y: 25, pressure: 0.6 },
    ],
    createdAt: 1000,
  };
}

function makePage(
  id: string,
  opts?: { label?: string; strokes?: Stroke[]; hasPdf?: boolean }
): NotePage {
  return {
    id,
    width: 816,
    height: 1056,
    template: 'ruled',
    theme: 'dark-slate',
    strokes: opts?.strokes ?? [],
    images: [],
    label: opts?.label,
    pdfRef: opts?.hasPdf
      ? { pdfAssetId: 'pdf-1', pageIndex: 0, originalWidth: 816, originalHeight: 1056 }
      : undefined,
  };
}

describe('thumbnailCache', () => {
  it('detects stroke additions, removals, and recolors in page signature', () => {
    const s1 = makeStroke('s1', '#22d3ee');
    const s2 = makeStroke('s2', '#fde047');
    const pA = makePage('p1', { strokes: [s1, s2] });
    const pSame = makePage('p1', { strokes: pA.strokes });
    const pAdded = makePage('p1', { strokes: [s1, s2, makeStroke('s3')] });
    const pRecolored = makePage('p1', { strokes: [makeStroke('s1', '#f43f5e'), s2] });

    assert.equal(buildPageThumbnailSignature(pA), buildPageThumbnailSignature(pSame));
    assert.notEqual(buildPageThumbnailSignature(pA), buildPageThumbnailSignature(pAdded));
    assert.notEqual(buildPageThumbnailSignature(pA), buildPageThumbnailSignature(pRecolored));
  });

  it('evicts least-recently-used entries and revokes replaced URLs', () => {
    const evicted: string[] = [];
    const cache = new LruThumbnailCache(2, (url) => evicted.push(url));

    cache.set('p1', 'sig1', 'blob:1');
    cache.set('p2', 'sig2', 'blob:2');
    // Touch p1 so p2 becomes oldest
    assert.equal(cache.get('p1', 'sig1'), 'blob:1');

    // Adding p3 should evict p2
    cache.set('p3', 'sig3', 'blob:3');
    assert.equal(cache.size, 2);
    assert.equal(cache.get('p2', 'sig2'), null);
    assert.equal(cache.get('p1', 'sig1'), 'blob:1');
    assert.deepEqual(evicted, ['blob:2']);

    // Updating p1 with new signature should revoke old blob:1
    cache.set('p1', 'sig1-new', 'blob:1-new');
    assert.deepEqual(evicted, ['blob:2', 'blob:1']);
  });

  it('filters overview pages by query, titled-only, and pdf-only cleanly', () => {
    const pages = [
      makePage('p1', { label: 'Thermodynamics Intro', strokes: [makeStroke('a')] }),
      makePage('p2', { strokes: [makeStroke('b')], hasPdf: true }),
      makePage('p3', { label: 'Formula Sheet', hasPdf: true }),
      makePage('p4'),
    ];

    assert.equal(filterOverviewPages(pages, '', 'all').length, 4);
    assert.deepEqual(
      filterOverviewPages(pages, '', 'titled').map((x) => x.page.id),
      ['p1', 'p3']
    );
    assert.deepEqual(
      filterOverviewPages(pages, '', 'pdf').map((x) => x.page.id),
      ['p2', 'p3']
    );
    assert.deepEqual(
      filterOverviewPages(pages, 'thermo', 'all').map((x) => x.page.id),
      ['p1']
    );
    assert.deepEqual(
      filterOverviewPages(pages, '4', 'all').map((x) => x.index),
      [3]
    );
  });
});
