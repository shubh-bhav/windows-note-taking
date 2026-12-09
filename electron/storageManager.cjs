const fs = require('node:fs');
const path = require('node:path');

function sanitizeStorageId(id) {
  if (typeof id !== 'string' || !/^[a-zA-Z0-9._-]{1,120}$/.test(id) || id.includes('..')) {
    throw new Error('Invalid storage identifier');
  }
  return id;
}

function resolveConfinedPath(baseDir, subDir, filename) {
  const root = subDir ? path.resolve(baseDir, subDir) : path.resolve(baseDir);
  const resolved = path.resolve(root, filename);
  if (!resolved.startsWith(root + path.sep)) {
    throw new Error('Blocked unsafe storage path');
  }
  return resolved;
}

let tmpSeq = 0;

const RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);

function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function atomicWriteFile(filePath, content) {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${++tmpSeq}.tmp`;
  try {
    await fs.promises.writeFile(tmpPath, content);
    const backoffMs = [35, 75, 140];
    for (let attempt = 0; ; attempt += 1) {
      try {
        await fs.promises.rename(tmpPath, filePath);
        return;
      } catch (err) {
        const code = err && err.code;
        if (attempt < backoffMs.length && RETRYABLE_RENAME_CODES.has(code)) {
          await sleepMs(backoffMs[attempt]);
          continue;
        }
        throw err;
      }
    }
  } catch (err) {
    try {
      await fs.promises.unlink(tmpPath);
    } catch {
      // Ignore cleanup failures if tmp file was already moved or removed
    }
    throw err;
  }
}

function readStorageConfig(configPath) {
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.customFolderPath === 'string' && parsed.customFolderPath.trim()) {
      const normalized = path.resolve(parsed.customFolderPath.trim());
      if (fs.existsSync(normalized) && fs.statSync(normalized).isDirectory()) {
        return { customFolderPath: normalized };
      }
    }
  } catch {
    // Missing or unreadable config falls back to default storage
  }
  return { customFolderPath: null };
}

async function writeStorageConfig(configPath, customFolderPath) {
  const dir = path.dirname(configPath);
  await fs.promises.mkdir(dir, { recursive: true });
  const payload = {
    customFolderPath: customFolderPath ? path.resolve(customFolderPath) : null,
    updatedAt: Date.now(),
  };
  await atomicWriteFile(configPath, JSON.stringify(payload, null, 2));
}

function sanitizeExportFilename(rawName, expectedExt) {
  const ext = typeof expectedExt === 'string' && expectedExt.startsWith('.')
    ? expectedExt.toLowerCase()
    : '';
  const baseOnly = path.basename(typeof rawName === 'string' ? rawName : '');
  const withoutExt =
    ext && baseOnly.toLowerCase().endsWith(ext)
      ? baseOnly.slice(0, baseOnly.length - ext.length)
      : baseOnly;
  const cleaned = withoutExt
    .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 120);
  const stem = cleaned || 'vellum-note';
  return ext ? `${stem}${ext}` : stem;
}

function resolveInitialDialogDir(customFolderPath, fallbackDir) {
  if (typeof customFolderPath === 'string' && customFolderPath.trim()) {
    const resolved = path.resolve(customFolderPath.trim());
    try {
      if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
        return resolved;
      }
    } catch {
      // Fall back if custom folder is temporarily inaccessible
    }
  }
  return path.resolve(fallbackDir);
}

function normalizeBinaryPayload(data) {
  if (Buffer.isBuffer(data)) return data;
  if (data instanceof Uint8Array) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  }
  if (data instanceof ArrayBuffer) {
    return Buffer.from(data);
  }
  if (Array.isArray(data)) {
    return Buffer.from(data);
  }
  if (typeof data === 'string') {
    return Buffer.from(data, 'utf8');
  }
  throw new Error('Missing export payload data');
}

async function atomicWriteExportFile(targetPath, data) {
  if (typeof targetPath !== 'string' || !targetPath.trim()) {
    throw new Error('Invalid export destination path');
  }
  const resolved = path.resolve(targetPath.trim());
  await fs.promises.mkdir(path.dirname(resolved), { recursive: true });
  const buffer = normalizeBinaryPayload(data);
  await atomicWriteFile(resolved, buffer);
  return resolved;
}

function createFolderStorage(folderPath) {
  const baseDir = path.resolve(folderPath);
  const notebooksDir = path.join(baseDir, 'notebooks');
  const assetsDir = path.join(baseDir, 'pdf-assets');
  const metaPath = path.join(baseDir, 'vellum-meta.json');
  const writeChains = new Map();

  function enqueueWrite(key, fn) {
    const prev = writeChains.get(key) || Promise.resolve();
    const next = prev.then(fn, fn);
    const tail = next.catch(() => {}).finally(() => {
      if (writeChains.get(key) === tail) {
        writeChains.delete(key);
      }
    });
    writeChains.set(key, tail);
    return next;
  }

  async function ensureDirs() {
    await fs.promises.mkdir(notebooksDir, { recursive: true });
    await fs.promises.mkdir(assetsDir, { recursive: true });
  }

  async function listNotebooks() {
    await ensureDirs();
    const entries = await fs.promises.readdir(notebooksDir, { withFileTypes: true });
    const notebooks = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      const target = resolveConfinedPath(baseDir, 'notebooks', entry.name);
      try {
        const raw = await fs.promises.readFile(target, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.id === 'string' && Array.isArray(parsed.pages)) {
          notebooks.push(parsed);
        }
      } catch {
        // Skip unreadable or non-notebook JSON files safely
      }
    }
    return notebooks.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  async function saveNotebook(notebook) {
    if (!notebook || typeof notebook !== 'object') {
      throw new Error('Invalid notebook payload');
    }
    const safeId = sanitizeStorageId(notebook.id);
    return enqueueWrite(`nb:${safeId}`, async () => {
      await ensureDirs();
      const target = resolveConfinedPath(baseDir, 'notebooks', `${safeId}.json`);
      await atomicWriteFile(target, JSON.stringify(notebook));
    });
  }

  async function deleteNotebook(id) {
    const safeId = sanitizeStorageId(id);
    return enqueueWrite(`nb:${safeId}`, async () => {
      const target = resolveConfinedPath(baseDir, 'notebooks', `${safeId}.json`);
      try {
        await fs.promises.unlink(target);
      } catch (err) {
        if (!err || err.code !== 'ENOENT') throw err;
      }
    });
  }

  async function savePdfAsset(asset) {
    if (!asset || typeof asset !== 'object') {
      throw new Error('Invalid PDF asset payload');
    }
    const safeId = sanitizeStorageId(asset.id);
    return enqueueWrite(`pdf:${safeId}`, async () => {
      await ensureDirs();

      let buffer;
      if (Buffer.isBuffer(asset.data)) {
        buffer = asset.data;
      } else if (asset.data instanceof Uint8Array) {
        buffer = Buffer.from(asset.data.buffer, asset.data.byteOffset, asset.data.byteLength);
      } else if (asset.data instanceof ArrayBuffer) {
        buffer = Buffer.from(asset.data);
      } else if (Array.isArray(asset.data)) {
        buffer = Buffer.from(asset.data);
      } else if (typeof asset.base64 === 'string') {
        buffer = Buffer.from(asset.base64, 'base64');
      } else {
        throw new Error('Missing PDF asset binary data');
      }

      const pdfPath = resolveConfinedPath(baseDir, 'pdf-assets', `${safeId}.pdf`);
      const metaAssetPath = resolveConfinedPath(baseDir, 'pdf-assets', `${safeId}.meta.json`);
      await atomicWriteFile(pdfPath, buffer);
      await atomicWriteFile(
        metaAssetPath,
        JSON.stringify({ id: safeId, name: typeof asset.name === 'string' ? asset.name : `${safeId}.pdf` }, null, 2)
      );
    });
  }

  async function getPdfAsset(id) {
    const safeId = sanitizeStorageId(id);
    const pdfPath = resolveConfinedPath(baseDir, 'pdf-assets', `${safeId}.pdf`);
    const metaAssetPath = resolveConfinedPath(baseDir, 'pdf-assets', `${safeId}.meta.json`);
    try {
      const data = await fs.promises.readFile(pdfPath);
      let name = `${safeId}.pdf`;
      try {
        const metaRaw = await fs.promises.readFile(metaAssetPath, 'utf8');
        const metaParsed = JSON.parse(metaRaw);
        if (metaParsed && typeof metaParsed.name === 'string') {
          name = metaParsed.name;
        }
      } catch {
        // Fallback name if metadata file is missing
      }
      return {
        id: safeId,
        name,
        data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
      };
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        // Fallback to single JSON asset file if created by browser File System API
        try {
          const jsonPath = resolveConfinedPath(baseDir, 'pdf-assets', `${safeId}.json`);
          const raw = await fs.promises.readFile(jsonPath, 'utf8');
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.base64 === 'string') {
            const buf = Buffer.from(parsed.base64, 'base64');
            return {
              id: safeId,
              name: typeof parsed.name === 'string' ? parsed.name : `${safeId}.pdf`,
              data: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
            };
          }
        } catch {
          return undefined;
        }
        return undefined;
      }
      throw err;
    }
  }

  async function readMetaMap() {
    try {
      const raw = await fs.promises.readFile(metaPath, 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  async function getMeta(key) {
    if (typeof key !== 'string' || !key) return undefined;
    const map = await readMetaMap();
    return map[key];
  }

  async function setMeta(key, value) {
    if (typeof key !== 'string' || !key) return;
    return enqueueWrite('__meta__', async () => {
      await fs.promises.mkdir(baseDir, { recursive: true });
      const map = await readMetaMap();
      map[key] = value;
      await atomicWriteFile(metaPath, JSON.stringify(map, null, 2));
    });
  }

  async function flushAll() {
    while (writeChains.size > 0) {
      const pending = Array.from(writeChains.values());
      await Promise.allSettled(pending);
    }
  }

  return {
    baseDir,
    ensureDirs,
    listNotebooks,
    saveNotebook,
    deleteNotebook,
    savePdfAsset,
    getPdfAsset,
    getMeta,
    setMeta,
    flushAll,
  };
}

module.exports = {
  atomicWriteExportFile,
  createFolderStorage,
  normalizeBinaryPayload,
  readStorageConfig,
  resolveConfinedPath,
  resolveInitialDialogDir,
  sanitizeExportFilename,
  sanitizeStorageId,
  writeStorageConfig,
};
