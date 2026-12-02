import {
  Notebook,
  NotebookBackupPayload,
  PdfAssetRecord,
} from '../types/notebook';

const DB_NAME = 'vellum-note-db';
const DB_VERSION = 1;
const STORE_NOTEBOOKS = 'notebooks';
const STORE_PDF_ASSETS = 'pdfAssets';
const STORE_META = 'meta';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NOTEBOOKS)) {
        db.createObjectStore(STORE_NOTEBOOKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PDF_ASSETS)) {
        db.createObjectStore(STORE_PDF_ASSETS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listNotebooks(): Promise<Notebook[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NOTEBOOKS, 'readonly');
  const store = tx.objectStore(STORE_NOTEBOOKS);
  const all = (await txPromise(store.getAll())) as Notebook[];
  db.close();
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveNotebook(notebook: Notebook): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NOTEBOOKS, 'readwrite');
  await txPromise(tx.objectStore(STORE_NOTEBOOKS).put(notebook));
  db.close();
}

export async function deleteNotebookById(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NOTEBOOKS, 'readwrite');
  await txPromise(tx.objectStore(STORE_NOTEBOOKS).delete(id));
  db.close();
}

export async function savePdfAsset(asset: PdfAssetRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_PDF_ASSETS, 'readwrite');
  await txPromise(tx.objectStore(STORE_PDF_ASSETS).put(asset));
  db.close();
}

export async function getPdfAsset(id: string): Promise<PdfAssetRecord | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_PDF_ASSETS, 'readonly');
  const res = (await txPromise(tx.objectStore(STORE_PDF_ASSETS).get(id))) as
    | PdfAssetRecord
    | undefined;
  db.close();
  return res;
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readonly');
  const res = (await txPromise(tx.objectStore(STORE_META).get(key))) as
    | { key: string; value: T }
    | undefined;
  db.close();
  return res?.value;
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readwrite');
  await txPromise(tx.objectStore(STORE_META).put({ key, value }));
  db.close();
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function createNotebookBackupPayload(
  notebook: Notebook
): Promise<NotebookBackupPayload> {
  const assetIds = new Set<string>();
  for (const page of notebook.pages) {
    if (page.pdfRef?.pdfAssetId) {
      assetIds.add(page.pdfRef.pdfAssetId);
    }
  }

  const pdfAssets: Record<string, { name: string; base64: string }> = {};
  for (const id of assetIds) {
    const asset = await getPdfAsset(id);
    if (asset) {
      pdfAssets[id] = {
        name: asset.name,
        base64: arrayBufferToBase64(asset.data),
      };
    }
  }

  return {
    format: 'vellum-note-backup',
    version: 1,
    exportedAt: Date.now(),
    notebook,
    pdfAssets,
  };
}

export async function restoreNotebookBackupPayload(
  payload: NotebookBackupPayload
): Promise<Notebook> {
  if (payload?.format !== 'vellum-note-backup' || !payload.notebook?.pages) {
    throw new Error('Invalid .note backup file format.');
  }

  // Restore embedded PDF assets first
  if (payload.pdfAssets) {
    for (const [id, entry] of Object.entries(payload.pdfAssets)) {
      await savePdfAsset({
        id,
        name: entry.name,
        data: base64ToArrayBuffer(entry.base64),
      });
    }
  }

  // Generate a fresh notebook ID if needed or overwrite cleanly with updated timestamp
  const restored: Notebook = {
    ...payload.notebook,
    id: `nb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    updatedAt: Date.now(),
  };
  await saveNotebook(restored);
  return restored;
}
