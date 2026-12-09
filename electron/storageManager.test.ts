import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  atomicWriteExportFile,
  createFolderStorage,
  readStorageConfig,
  resolveInitialDialogDir,
  sanitizeExportFilename,
  sanitizeStorageId,
  writeStorageConfig,
} = require('./storageManager.cjs');

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vellum-storage-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Electron folder storage manager', () => {
  it('saves, lists (sorted by updatedAt), and deletes notebooks inside the chosen folder', async () => {
    const folder = makeTempDir();
    const store = createFolderStorage(folder);

    await store.saveNotebook({
      id: 'nb-older',
      title: 'Older Notes',
      createdAt: 1000,
      updatedAt: 1000,
      defaultTemplate: 'dotted',
      defaultTheme: 'pitch-black',
      pages: [],
    });
    await store.saveNotebook({
      id: 'nb-newer',
      title: 'Physics D Drive',
      createdAt: 2000,
      updatedAt: 5000,
      defaultTemplate: 'ruled',
      defaultTheme: 'warm-paper',
      pages: [{ id: 'p1', width: 816, height: 1056, template: 'ruled', theme: 'warm-paper', strokes: [], images: [] }],
    });

    const list = await store.listNotebooks();
    assert.equal(list.length, 2);
    assert.equal(list[0].id, 'nb-newer');
    assert.equal(list[1].id, 'nb-older');
    assert.ok(fs.existsSync(path.join(folder, 'notebooks', 'nb-newer.json')));

    await store.deleteNotebook('nb-older');
    const afterDelete = await store.listNotebooks();
    assert.equal(afterDelete.length, 1);
    assert.equal(afterDelete[0].id, 'nb-newer');
  });

  it('stores and retrieves binary PDF assets and metadata inside pdf-assets', async () => {
    const folder = makeTempDir();
    const store = createFolderStorage(folder);
    const bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52]); // %PDF-1.4

    await store.savePdfAsset({
      id: 'pdf-asset-1',
      name: 'Lecture04.pdf',
      data: bytes,
    });

    const loaded = await store.getPdfAsset('pdf-asset-1');
    assert.ok(loaded);
    assert.equal(loaded.name, 'Lecture04.pdf');
    assert.deepEqual(Array.from(loaded.data), Array.from(bytes));
  });

  it('persists and resets storage config cleanly and blocks unsafe traversal IDs', async () => {
    const configDir = makeTempDir();
    const dataFolder = makeTempDir();
    const configFile = path.join(configDir, 'storage-config.json');

    await writeStorageConfig(configFile, dataFolder);
    assert.equal(readStorageConfig(configFile).customFolderPath, dataFolder);

    await writeStorageConfig(configFile, null);
    assert.equal(readStorageConfig(configFile).customFolderPath, null);

    assert.throws(() => sanitizeStorageId('../evil'));
    assert.throws(() => sanitizeStorageId('sub/dir'));
    assert.throws(() => sanitizeStorageId('..\\win'));
  });

  it('serializes concurrent meta writes and rapid notebook saves without losing keys or failing rename', async () => {
    const folder = makeTempDir();
    const store = createFolderStorage(folder);

    await Promise.all([
      store.setMeta('activeNotebookId', 'nb-1'),
      store.setMeta('sidebarViewMode', 'compact'),
      store.setMeta('penPresets', [{ id: 'p1', widthMm: 0.8 }]),
      store.setMeta('welcomeSeeded', true),
    ]);

    assert.equal(await store.getMeta('activeNotebookId'), 'nb-1');
    assert.equal(await store.getMeta('sidebarViewMode'), 'compact');
    assert.deepEqual(await store.getMeta('penPresets'), [{ id: 'p1', widthMm: 0.8 }]);
    assert.equal(await store.getMeta('welcomeSeeded'), true);

    await Promise.all(
      Array.from({ length: 8 }, (_, idx) =>
        store.saveNotebook({
          id: 'nb-rapid',
          title: `Rev ${idx}`,
          createdAt: 1000,
          updatedAt: 1000 + idx,
          defaultTemplate: 'blank',
          defaultTheme: 'pitch-black',
          pages: [],
        })
      )
    );

    const listed = await store.listNotebooks();
    assert.equal(listed.length, 1);
    assert.equal(listed[0].updatedAt, 1007);
    assert.equal(listed[0].title, 'Rev 7');
  });

  it('sanitizes export filenames, resolves initial dialog folders, and writes exports atomically without disturbing notebook listings', async () => {
    const selectedFolder = makeTempDir();
    const fallbackFolder = makeTempDir();
    const missingFolder = path.join(selectedFolder, 'does-not-exist');

    assert.equal(sanitizeExportFilename('../evil/Physics: Notes?.pdf', '.pdf'), 'Physics_ Notes_.pdf');
    assert.equal(sanitizeExportFilename('   ', '.note'), 'vellum-note.note');
    assert.equal(sanitizeExportFilename('Lecture 04', '.pdf'), 'Lecture 04.pdf');

    assert.equal(resolveInitialDialogDir(selectedFolder, fallbackFolder), selectedFolder);
    assert.equal(resolveInitialDialogDir(missingFolder, fallbackFolder), fallbackFolder);
    assert.equal(resolveInitialDialogDir(null, fallbackFolder), fallbackFolder);

    const store = createFolderStorage(selectedFolder);
    await store.saveNotebook({
      id: 'nb-export-isolation',
      title: 'Isolated Note',
      createdAt: 1000,
      updatedAt: 2000,
      defaultTemplate: 'blank',
      defaultTheme: 'pitch-black',
      pages: [],
    });

    const exportedPdfPath = path.join(selectedFolder, sanitizeExportFilename('Isolated Note', '.pdf'));
    const exportedNotePath = path.join(selectedFolder, sanitizeExportFilename('Isolated Note', '.note'));
    await atomicWriteExportFile(exportedPdfPath, new Uint8Array([37, 80, 68, 70]));
    await atomicWriteExportFile(exportedNotePath, JSON.stringify({ format: 'vellum-note-backup' }));

    assert.equal(fs.readFileSync(exportedPdfPath).subarray(0, 4).toString('utf8'), '%PDF');
    assert.ok(fs.existsSync(exportedNotePath));

    const notebooks = await store.listNotebooks();
    assert.equal(notebooks.length, 1);
    assert.equal(notebooks[0].id, 'nb-export-isolation');
  });

  it('flushes all pending queued writes cleanly before shutdown', async () => {
    const folder = makeTempDir();
    const store = createFolderStorage(folder);

    const p1 = store.saveNotebook({
      id: 'nb-flush-1',
      title: 'Flush Test 1',
      createdAt: 1000,
      updatedAt: 2000,
      defaultTemplate: 'blank',
      defaultTheme: 'warm-paper',
      pages: [],
    });
    const p2 = store.setMeta('lastFlushCheck', 'ok');

    await store.flushAll();
    await Promise.all([p1, p2]);

    const listed = await store.listNotebooks();
    assert.equal(listed.length, 1);
    assert.equal(await store.getMeta('lastFlushCheck'), 'ok');
  });
});
