import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { getAssetMimeType, resolveAppAssetPath } = require('./assetResolver.cjs');

test('returns explicit JS MIME type for .mjs PDF worker and .js bundles', () => {
  assert.equal(getAssetMimeType('/dist/assets/pdf.worker.min.mjs'), 'text/javascript; charset=utf-8');
  assert.equal(getAssetMimeType('/dist/assets/index.js'), 'text/javascript; charset=utf-8');
  assert.equal(getAssetMimeType('/dist/icon.svg'), 'image/svg+xml');
  assert.equal(getAssetMimeType('/dist/index.html'), 'text/html; charset=utf-8');
});

test('resolves existing static assets inside dist and blocks directory traversal', () => {
  const distDir = path.resolve('/mock/dist');
  const existing = new Set([
    path.join(distDir, 'index.html'),
    path.join(distDir, 'assets', 'pdf.worker.min.mjs'),
  ]);
  const existsSync = (p: string) => existing.has(p);
  const statSync = () => ({ isFile: () => true });

  assert.equal(
    resolveAppAssetPath(distDir, 'app://vellum-note/', existsSync, statSync),
    path.join(distDir, 'index.html')
  );
  assert.equal(
    resolveAppAssetPath(distDir, 'app://vellum-note/assets/pdf.worker.min.mjs', existsSync, statSync),
    path.join(distDir, 'assets', 'pdf.worker.min.mjs')
  );
  assert.equal(
    resolveAppAssetPath(distDir, 'app://vellum-note/../../etc/passwd', existsSync, statSync),
    path.join(distDir, 'index.html')
  );
  assert.equal(
    resolveAppAssetPath(distDir, 'app://vellum-note/nonexistent-route', existsSync, statSync),
    path.join(distDir, 'index.html')
  );
});
