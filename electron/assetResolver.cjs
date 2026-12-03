const fs = require('node:fs');
const path = require('node:path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

function getAssetMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function resolveAppAssetPath(distDir, requestUrl, existsSync = fs.existsSync, statSync = fs.statSync) {
  const resolvedDist = path.resolve(distDir);
  const indexHtml = path.join(resolvedDist, 'index.html');

  let pathname = '/';
  try {
    const parsed = new URL(requestUrl);
    pathname = decodeURIComponent(parsed.pathname || '/');
  } catch {
    return indexHtml;
  }

  const trimmed = pathname.replace(/^\/+/, '');
  if (!trimmed) {
    return indexHtml;
  }

  const candidate = path.resolve(resolvedDist, trimmed);
  const insideDist =
    candidate === resolvedDist || candidate.startsWith(resolvedDist + path.sep);

  if (!insideDist) {
    return indexHtml;
  }

  try {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return candidate;
    }
  } catch {
    return indexHtml;
  }

  return indexHtml;
}

module.exports = {
  getAssetMimeType,
  resolveAppAssetPath,
};
