import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LruPdfDocCache,
  MAX_PDF_RENDER_DIM_PX,
  computePdfRenderDensity,
} from './pdfCache';

test('LruPdfDocCache evicts least-recently-used PDF proxies and calls onEvict', () => {
  const destroyed: string[] = [];
  const cache = new LruPdfDocCache<{ id: string }>(3, (doc) => destroyed.push(doc.id));

  cache.set('a', { id: 'a' });
  cache.set('b', { id: 'b' });
  cache.set('c', { id: 'c' });
  assert.equal(cache.size, 3);

  // Touch 'a' so 'b' becomes LRU
  assert.equal(cache.get('a')?.id, 'a');

  cache.set('d', { id: 'd' });
  assert.equal(cache.size, 3);
  assert.deepEqual(destroyed, ['b']);
  assert.equal(cache.get('b'), undefined);
  assert.equal(cache.get('a')?.id, 'a');
  assert.equal(cache.get('c')?.id, 'c');
  assert.equal(cache.get('d')?.id, 'd');

  cache.clear();
  assert.equal(cache.size, 0);
  assert.equal(destroyed.length, 4);
});

test('computePdfRenderDensity caps thumbnails and protects VRAM on zoomed pages', () => {
  assert.equal(computePdfRenderDensity(816, 1056, 2, 2, true), 0.5);

  const normal = computePdfRenderDensity(816, 1056, 1.0, 2, false);
  assert.ok(normal >= 1.5 && normal <= 2.5);

  const zoomed4x = computePdfRenderDensity(816, 2048, 4.0, 2, false);
  assert.ok(2048 * zoomed4x <= MAX_PDF_RENDER_DIM_PX + 1);
});
