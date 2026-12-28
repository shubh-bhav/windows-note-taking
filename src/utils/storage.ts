import {
  Notebook,
  NotebookBackupPayload,
  PdfAssetRecord,
} from '../types/notebook';
import {
  ExportKind,
  FilePickerAcceptType,
  OpenDocumentKind,
  buildFilePickerTypes,
  resolveExportStrategy,
  resolveOpenStrategy,
  sanitizeExportFilename,
} from './fileDialogRouting';

export interface VellumDesktopBridge {
  isDesktop: true;
  getStorageInfo: () => Promise<{ mode: 'default' | 'folder'; folderPath: string | null }>;
  chooseStorageFolder: () => Promise<{ canceled: boolean; folderPath: string | null }>;
  resetStorageFolder: () => Promise<{ mode: 'default' | 'folder'; folderPath: string | null }>;
  openStorageFolder: () => Promise<boolean>;
  listNotebooks: () => Promise<Notebook[]>;
  saveNotebook: (notebook: Notebook) => Promise<void>;
  deleteNotebook: (id: string) => Promise<void>;
  savePdfAsset: (asset: { id: string; name: string; data: Uint8Array }) => Promise<void>;
  getPdfAsset: (id: string) => Promise<{ id: string; name: string; data: Uint8Array } | undefined>;
  getMeta: <T = unknown>(key: string) => Promise<T | undefined>;
  setMeta: <T = unknown>(key: string, value: T) => Promise<void>;
  saveExportFile?: (payload: {
    kind: ExportKind;
    suggestedName: string;
    data: Uint8Array | string;
  }) => Promise<{ canceled: boolean; filePath: string | null }>;
  openDocumentFile?: (payload: {
    kind: OpenDocumentKind;
  }) => Promise<
    | { canceled: true }
    | {
        canceled: false;
        filePath: string;
        name: string;
        mimeType: string;
        data: Uint8Array;
      }
  >;
  vault?: {
    setup: (payload: {
      password: string;
      payloadJson: string;
      iterations?: number;
      hint?: string;
    }) => Promise<unknown>;
    unlock: (payload: { password: string; record: unknown }) => Promise<string>;
    encryptSession: (payload: {
      payloadJson: string;
      saltB64: string;
      iterations: number;
      hint?: string;
    }) => Promise<unknown>;
    changePassword: (payload: {
      currentRecord: unknown;
      currentPassword: string;
      newPassword: string;
      nextHint?: string;
    }) => Promise<{ payloadJson: string; record: unknown }>;
    lock: () => Promise<void>;
  };
}

declare global {
  interface Window {
    vellumDesktop?: VellumDesktopBridge;
    showDirectoryPicker?: (options?: {
      id?: string;
      mode?: 'read' | 'readwrite';
    }) => Promise<FileSystemDirectoryHandle>;
    showSaveFilePicker?: (options?: {
      suggestedName?: string;
      startIn?: FileSystemHandle | string;
      types?: FilePickerAcceptType[];
      excludeAcceptAllOption?: boolean;
    }) => Promise<FileSystemFileHandle>;
    showOpenFilePicker?: (options?: {
      multiple?: boolean;
      startIn?: FileSystemHandle | string;
      types?: FilePickerAcceptType[];
      excludeAcceptAllOption?: boolean;
    }) => Promise<FileSystemFileHandle[]>;
  }
}

export interface StorageLocationStatus {
  backend: 'electron-folder' | 'electron-default' | 'browser-folder' | 'browser-default';
  canPickFolder: boolean;
  canOpenFolder: boolean;
  folderLabel: string | null;
  needsReconnect?: boolean;
  previewNotice?: string;
}

const DB_NAME = 'vellum-note-db';
const DB_VERSION = 1;
const STORE_NOTEBOOKS = 'notebooks';
const STORE_PDF_ASSETS = 'pdfAssets';
const STORE_META = 'meta';
const META_BROWSER_FOLDER_HANDLE = 'browserFolderHandle';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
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
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function txPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetMeta<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readonly');
  const res = (await txPromise(tx.objectStore(STORE_META).get(key))) as
    | { key: string; value: T }
    | undefined;
  return res?.value;
}

async function idbSetMeta<T>(key: string, value: T): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readwrite');
  await txPromise(tx.objectStore(STORE_META).put({ key, value }));
}

async function idbDeleteMeta(key: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readwrite');
  await txPromise(tx.objectStore(STORE_META).delete(key));
}

async function idbListNotebooks(): Promise<Notebook[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NOTEBOOKS, 'readonly');
  const all = (await txPromise(tx.objectStore(STORE_NOTEBOOKS).getAll())) as Notebook[];
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

async function idbSaveNotebook(notebook: Notebook): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NOTEBOOKS, 'readwrite');
  await txPromise(tx.objectStore(STORE_NOTEBOOKS).put(notebook));
}

async function idbDeleteNotebookById(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_NOTEBOOKS, 'readwrite');
  await txPromise(tx.objectStore(STORE_NOTEBOOKS).delete(id));
}

async function idbSavePdfAsset(asset: PdfAssetRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_PDF_ASSETS, 'readwrite');
  await txPromise(tx.objectStore(STORE_PDF_ASSETS).put(asset));
}

async function idbGetPdfAsset(id: string): Promise<PdfAssetRecord | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_PDF_ASSETS, 'readonly');
  const res = (await txPromise(tx.objectStore(STORE_PDF_ASSETS).get(id))) as
    | PdfAssetRecord
    | undefined;
  return res;
}

// Browser File System Access API helpers
function sanitizeHandleId(id: string): string {
  if (!id || !/^[a-zA-Z0-9._-]{1,120}$/.test(id) || id.includes('..')) {
    throw new Error('Invalid storage identifier');
  }
  return id;
}

type PermissionCapableHandle = FileSystemDirectoryHandle & {
  queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
};

let activeBrowserFolderHandle: PermissionCapableHandle | null = null;

async function resolveGrantedBrowserFolder(): Promise<PermissionCapableHandle | null> {
  if (typeof window === 'undefined' || window.vellumDesktop) return null;
  try {
    const handle =
      activeBrowserFolderHandle ??
      (await idbGetMeta<PermissionCapableHandle>(META_BROWSER_FOLDER_HANDLE));
    if (!handle) return null;
    const perm = (await handle.queryPermission?.({ mode: 'readwrite' })) ?? 'granted';
    if (perm === 'granted') {
      activeBrowserFolderHandle = handle;
      return handle;
    }
    return null;
  } catch {
    return null;
  }
}

async function fsReadJsonFile<T>(dir: FileSystemDirectoryHandle, filename: string): Promise<T | undefined> {
  try {
    const fileHandle = await dir.getFileHandle(filename);
    const file = await fileHandle.getFile();
    return JSON.parse(await file.text()) as T;
  } catch {
    return undefined;
  }
}

async function fsWriteJsonFile(dir: FileSystemDirectoryHandle, filename: string, data: unknown): Promise<void> {
  const fileHandle = await dir.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(JSON.stringify(data));
  await writable.close();
}

async function fsListNotebooks(root: FileSystemDirectoryHandle): Promise<Notebook[]> {
  const nbDir = await root.getDirectoryHandle('notebooks', { create: true });
  const notebooks: Notebook[] = [];
  const entries = (nbDir as unknown as { values: () => AsyncIterable<FileSystemHandle> }).values();
  for await (const entry of entries) {
    if (entry.kind === 'file' && entry.name.endsWith('.json')) {
      try {
        const file = await (entry as FileSystemFileHandle).getFile();
        const parsed = JSON.parse(await file.text()) as Notebook;
        if (parsed && typeof parsed.id === 'string' && Array.isArray(parsed.pages)) {
          notebooks.push(parsed);
        }
      } catch {
        // Ignore invalid files
      }
    }
  }
  return notebooks.sort((a, b) => b.updatedAt - a.updatedAt);
}

let cachedElectronFolderActive: boolean | null = null;

async function isElectronFolderActive(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.vellumDesktop) return false;
  if (cachedElectronFolderActive !== null) return cachedElectronFolderActive;
  try {
    const info = await window.vellumDesktop.getStorageInfo();
    cachedElectronFolderActive = info.mode === 'folder' && Boolean(info.folderPath);
    return cachedElectronFolderActive;
  } catch {
    return false;
  }
}

export async function getStorageLocationStatus(): Promise<StorageLocationStatus> {
  if (typeof window !== 'undefined' && window.vellumDesktop) {
    const info = await window.vellumDesktop.getStorageInfo();
    const isFolder = info.mode === 'folder' && Boolean(info.folderPath);
    cachedElectronFolderActive = isFolder;
    if (isFolder && info.folderPath) {
      return {
        backend: 'electron-folder',
        canPickFolder: true,
        canOpenFolder: true,
        folderLabel: info.folderPath,
      };
    }
    return {
      backend: 'electron-default',
      canPickFolder: true,
      canOpenFolder: true,
      folderLabel: null,
    };
  }

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  const hasPicker =
    typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';

  if (hasPicker && !inIframe) {
    try {
      const handle =
        activeBrowserFolderHandle ??
        (await idbGetMeta<PermissionCapableHandle>(META_BROWSER_FOLDER_HANDLE));
      if (handle) {
        const perm = (await handle.queryPermission?.({ mode: 'readwrite' })) ?? 'granted';
        if (perm === 'granted') {
          activeBrowserFolderHandle = handle;
          return {
            backend: 'browser-folder',
            canPickFolder: true,
            canOpenFolder: false,
            folderLabel: handle.name,
          };
        }
        return {
          backend: 'browser-default',
          canPickFolder: true,
          canOpenFolder: false,
          folderLabel: handle.name,
          needsReconnect: perm === 'prompt',
        };
      }
    } catch {
      // Ignore handle read errors
    }
  }

  return {
    backend: 'browser-default',
    canPickFolder: Boolean(hasPicker && !inIframe),
    canOpenFolder: false,
    folderLabel: null,
    previewNotice: inIframe
      ? 'Folder auto-save works directly in the Windows desktop app (.exe) or in a standalone Chrome/Edge window.'
      : !hasPicker
        ? 'Your browser does not support folder access. Use the Windows desktop app (.exe) or Chrome/Edge.'
        : undefined,
  };
}

export async function listNotebooks(): Promise<Notebook[]> {
  let all: Notebook[];
  if (await isElectronFolderActive()) {
    all = await window.vellumDesktop!.listNotebooks();
  } else {
    const browserFolder = await resolveGrantedBrowserFolder();
    all = browserFolder ? await fsListNotebooks(browserFolder) : await idbListNotebooks();
  }
  return all.filter((nb) => !nb.isPrivateJournal);
}

export async function saveNotebook(notebook: Notebook): Promise<void> {
  if (notebook.isPrivateJournal) {
    // Private journal notebooks must only be persisted inside the encrypted vault
    return;
  }
  if (await isElectronFolderActive()) {
    await window.vellumDesktop!.saveNotebook(notebook);
    return;
  }
  const browserFolder = await resolveGrantedBrowserFolder();
  if (browserFolder) {
    const safeId = sanitizeHandleId(notebook.id);
    const nbDir = await browserFolder.getDirectoryHandle('notebooks', { create: true });
    await fsWriteJsonFile(nbDir, `${safeId}.json`, notebook);
    return;
  }
  await idbSaveNotebook(notebook);
}

export async function deleteNotebookById(id: string): Promise<void> {
  if (await isElectronFolderActive()) {
    await window.vellumDesktop!.deleteNotebook(id);
    return;
  }
  const browserFolder = await resolveGrantedBrowserFolder();
  if (browserFolder) {
    const safeId = sanitizeHandleId(id);
    const nbDir = await browserFolder.getDirectoryHandle('notebooks', { create: true });
    try {
      await nbDir.removeEntry(`${safeId}.json`);
    } catch {
      // Ignore missing file
    }
    return;
  }
  await idbDeleteNotebookById(id);
}

export async function savePdfAsset(asset: PdfAssetRecord): Promise<void> {
  if (await isElectronFolderActive()) {
    await window.vellumDesktop!.savePdfAsset({
      id: asset.id,
      name: asset.name,
      data: new Uint8Array(asset.data),
    });
    return;
  }
  const browserFolder = await resolveGrantedBrowserFolder();
  if (browserFolder) {
    const safeId = sanitizeHandleId(asset.id);
    const assetsDir = await browserFolder.getDirectoryHandle('pdf-assets', { create: true });
    await fsWriteJsonFile(assetsDir, `${safeId}.json`, {
      id: safeId,
      name: asset.name,
      base64: arrayBufferToBase64(asset.data),
    });
    return;
  }
  await idbSavePdfAsset(asset);
}

export async function getPdfAsset(id: string): Promise<PdfAssetRecord | undefined> {
  if (await isElectronFolderActive()) {
    const res = await window.vellumDesktop!.getPdfAsset(id);
    if (!res) return undefined;
    return {
      id: res.id,
      name: res.name,
      data: res.data.slice().buffer,
    };
  }
  const browserFolder = await resolveGrantedBrowserFolder();
  if (browserFolder) {
    const safeId = sanitizeHandleId(id);
    const assetsDir = await browserFolder.getDirectoryHandle('pdf-assets', { create: true });
    const parsed = await fsReadJsonFile<{ id: string; name: string; base64: string }>(
      assetsDir,
      `${safeId}.json`
    );
    if (parsed?.base64) {
      return {
        id: parsed.id,
        name: parsed.name,
        data: base64ToArrayBuffer(parsed.base64),
      };
    }
    return undefined;
  }
  return idbGetPdfAsset(id);
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  if (await isElectronFolderActive()) {
    return window.vellumDesktop!.getMeta<T>(key);
  }
  const browserFolder = await resolveGrantedBrowserFolder();
  if (browserFolder) {
    const map = await fsReadJsonFile<Record<string, unknown>>(browserFolder, 'vellum-meta.json');
    return map?.[key] as T | undefined;
  }
  return idbGetMeta<T>(key);
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  if (await isElectronFolderActive()) {
    await window.vellumDesktop!.setMeta(key, value);
    return;
  }
  const browserFolder = await resolveGrantedBrowserFolder();
  if (browserFolder) {
    const map = (await fsReadJsonFile<Record<string, unknown>>(browserFolder, 'vellum-meta.json')) ?? {};
    map[key] = value;
    await fsWriteJsonFile(browserFolder, 'vellum-meta.json', map);
    return;
  }
  await idbSetMeta(key, value);
}

async function collectReferencedPdfAssets(notebooks: Notebook[]): Promise<PdfAssetRecord[]> {
  const ids = new Set<string>();
  for (const nb of notebooks) {
    for (const p of nb.pages) {
      if (p.pdfRef?.pdfAssetId) ids.add(p.pdfRef.pdfAssetId);
    }
  }
  const assets: PdfAssetRecord[] = [];
  for (const id of ids) {
    const asset = await getPdfAsset(id);
    if (asset) assets.push(asset);
  }
  return assets;
}

function mergeNotebooks(existingInTarget: Notebook[], incoming: Notebook[]): Notebook[] {
  const map = new Map<string, Notebook>();
  for (const nb of existingInTarget) {
    if (nb.isPrivateJournal) continue;
    map.set(nb.id, nb);
  }
  for (const nb of incoming) {
    if (nb.isPrivateJournal) continue;
    const prev = map.get(nb.id);
    if (!prev || nb.updatedAt >= prev.updatedAt) {
      map.set(nb.id, nb);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function chooseStorageFolderAndSync(
  currentNotebooks: Notebook[],
  activeNotebookId: string
): Promise<{
  canceled: boolean;
  status: StorageLocationStatus;
  notebooks: Notebook[];
}> {
  const publicCurrent = currentNotebooks.filter((nb) => !nb.isPrivateJournal);
  const assetsToMigrate = await collectReferencedPdfAssets(publicCurrent);
  const existingEncryptedVault = await getMeta<unknown>('privateJournalVaultV1');

  if (typeof window !== 'undefined' && window.vellumDesktop) {
    const result = await window.vellumDesktop.chooseStorageFolder();
    if (result.canceled) {
      return {
        canceled: true,
        status: await getStorageLocationStatus(),
        notebooks: publicCurrent,
      };
    }
    cachedElectronFolderActive = Boolean(result.folderPath);
    const existingTarget = await listNotebooks();
    const merged = mergeNotebooks(existingTarget, publicCurrent);
    for (const asset of assetsToMigrate) {
      await savePdfAsset(asset);
    }
    for (const nb of merged) {
      await saveNotebook(nb);
    }
    await setMeta('welcomeSeeded', true);
    if (existingEncryptedVault) {
      const targetVault = await getMeta<unknown>('privateJournalVaultV1');
      if (!targetVault) {
        await setMeta('privateJournalVaultV1', existingEncryptedVault);
      }
    }
    if (activeNotebookId) await setMeta('activeNotebookId', activeNotebookId);

    return {
      canceled: false,
      status: await getStorageLocationStatus(),
      notebooks: merged,
    };
  }

  if (typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function') {
    const handle = (await window.showDirectoryPicker({
      id: 'vellum-note-storage',
      mode: 'readwrite',
    })) as PermissionCapableHandle;
    activeBrowserFolderHandle = handle;
    await idbSetMeta(META_BROWSER_FOLDER_HANDLE, handle);

    const existingTarget = await listNotebooks();
    const merged = mergeNotebooks(existingTarget, currentNotebooks);
    for (const asset of assetsToMigrate) {
      await savePdfAsset(asset);
    }
    for (const nb of merged) {
      await saveNotebook(nb);
    }
    await setMeta('welcomeSeeded', true);
    if (activeNotebookId) await setMeta('activeNotebookId', activeNotebookId);

    return {
      canceled: false,
      status: await getStorageLocationStatus(),
      notebooks: merged,
    };
  }

  throw new Error(
    'Custom folder selection is available in the Windows desktop app (.exe) or standalone Chrome/Edge.'
  );
}

export async function reconnectBrowserStorageFolder(
  currentNotebooks: Notebook[],
  activeNotebookId: string
): Promise<{ status: StorageLocationStatus; notebooks: Notebook[] }> {
  const handle = await idbGetMeta<PermissionCapableHandle>(META_BROWSER_FOLDER_HANDLE);
  if (!handle) {
    return {
      status: await getStorageLocationStatus(),
      notebooks: currentNotebooks,
    };
  }
  const perm = await handle.requestPermission?.({ mode: 'readwrite' });
  if (perm !== 'granted') {
    return {
      status: await getStorageLocationStatus(),
      notebooks: currentNotebooks,
    };
  }
  const assetsToMigrate = await collectReferencedPdfAssets(currentNotebooks);
  activeBrowserFolderHandle = handle;

  const existingTarget = await listNotebooks();
  const merged = mergeNotebooks(existingTarget, currentNotebooks);
  for (const asset of assetsToMigrate) {
    await savePdfAsset(asset);
  }
  for (const nb of merged) {
    await saveNotebook(nb);
  }
  await setMeta('welcomeSeeded', true);
  if (activeNotebookId) await setMeta('activeNotebookId', activeNotebookId);

  return {
    status: await getStorageLocationStatus(),
    notebooks: merged,
  };
}

export async function resetStorageFolderAndSync(
  currentNotebooks: Notebook[],
  activeNotebookId: string
): Promise<{ status: StorageLocationStatus; notebooks: Notebook[] }> {
  const publicCurrent = currentNotebooks.filter((nb) => !nb.isPrivateJournal);
  const assetsToKeep = await collectReferencedPdfAssets(publicCurrent);
  const existingEncryptedVault = await getMeta<unknown>('privateJournalVaultV1');

  if (typeof window !== 'undefined' && window.vellumDesktop) {
    await window.vellumDesktop.resetStorageFolder();
    cachedElectronFolderActive = false;
  } else {
    activeBrowserFolderHandle = null;
    await idbDeleteMeta(META_BROWSER_FOLDER_HANDLE);
  }

  const existingDefault = await idbListNotebooks();
  const merged = mergeNotebooks(existingDefault, publicCurrent);
  for (const asset of assetsToKeep) {
    await idbSavePdfAsset(asset);
  }
  for (const nb of merged) {
    await idbSaveNotebook(nb);
  }
  await idbSetMeta('welcomeSeeded', true);
  if (existingEncryptedVault) {
    const defaultVault = await idbGetMeta<unknown>('privateJournalVaultV1');
    if (!defaultVault) {
      await idbSetMeta('privateJournalVaultV1', existingEncryptedVault);
    }
  }
  if (activeNotebookId) await idbSetMeta('activeNotebookId', activeNotebookId);

  return {
    status: await getStorageLocationStatus(),
    notebooks: merged,
  };
}

export async function openActiveStorageFolder(): Promise<void> {
  if (typeof window !== 'undefined' && window.vellumDesktop) {
    await window.vellumDesktop.openStorageFolder();
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export interface FolderExportResult {
  canceled: boolean;
  method: 'electron-dialog' | 'browser-fs-picker' | 'browser-download';
  savedLabel: string | null;
}

function toPlainArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

export async function exportWithFolderPreference(options: {
  kind: ExportKind;
  suggestedTitle: string;
  buildPayload: () => Promise<{ data: Uint8Array | string; mimeType: string }>;
}): Promise<FolderExportResult> {
  const ext = options.kind === 'pdf' ? '.pdf' : '.note';
  const safeName = sanitizeExportFilename(options.suggestedTitle, ext);
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const strategy = resolveExportStrategy({
    hasDesktopBridge: Boolean(
      typeof window !== 'undefined' && window.vellumDesktop?.saveExportFile
    ),
    hasSavePicker:
      typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function',
    isInIframe,
    hasBrowserFolder: Boolean(activeBrowserFolderHandle),
  });

  if (strategy === 'browser-fs-picker' && activeBrowserFolderHandle && window.showSaveFilePicker) {
    let fileHandle: FileSystemFileHandle | null = null;
    try {
      // Request Save File Picker synchronously inside user gesture before any long export work
      fileHandle = await window.showSaveFilePicker({
        suggestedName: safeName,
        startIn: activeBrowserFolderHandle,
        types: buildFilePickerTypes(options.kind),
        excludeAcceptAllOption: false,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { canceled: true, method: 'browser-fs-picker', savedLabel: null };
      }
      fileHandle = null;
    }

    if (fileHandle) {
      const payload = await options.buildPayload();
      const writable = await fileHandle.createWritable();
      try {
        const writeBody =
          typeof payload.data === 'string'
            ? payload.data
            : toPlainArrayBuffer(payload.data);
        await writable.write(writeBody);
      } finally {
        await writable.close();
      }
      return {
        canceled: false,
        method: 'browser-fs-picker',
        savedLabel: fileHandle.name || safeName,
      };
    }
  }

  const payload = await options.buildPayload();

  if (strategy === 'electron-dialog' && window.vellumDesktop?.saveExportFile) {
    const res = await window.vellumDesktop.saveExportFile({
      kind: options.kind,
      suggestedName: safeName,
      data: payload.data,
    });
    if (res.canceled) {
      return { canceled: true, method: 'electron-dialog', savedLabel: null };
    }
    return {
      canceled: false,
      method: 'electron-dialog',
      savedLabel: res.filePath || safeName,
    };
  }

  const blob =
    typeof payload.data === 'string'
      ? new Blob([payload.data], { type: payload.mimeType })
      : new Blob([toPlainArrayBuffer(payload.data)], { type: payload.mimeType });
  downloadBlob(blob, safeName);
  return {
    canceled: false,
    method: 'browser-download',
    savedLabel: safeName,
  };
}

export type PickDocumentResult =
  | { status: 'picked'; file: File }
  | { status: 'canceled' }
  | { status: 'fallback-input' };

export async function openDocumentWithFolderPreference(
  kind: OpenDocumentKind,
  onFallbackInput: () => void
): Promise<PickDocumentResult> {
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const strategy = resolveOpenStrategy({
    hasDesktopBridge: Boolean(
      typeof window !== 'undefined' && window.vellumDesktop?.openDocumentFile
    ),
    hasOpenPicker:
      typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function',
    isInIframe,
    hasBrowserFolder: Boolean(activeBrowserFolderHandle),
  });

  if (strategy === 'fallback-input') {
    onFallbackInput();
    return { status: 'fallback-input' };
  }

  if (strategy === 'browser-fs-picker' && activeBrowserFolderHandle && window.showOpenFilePicker) {
    try {
      const [fileHandle] = await window.showOpenFilePicker({
        multiple: false,
        startIn: activeBrowserFolderHandle,
        types: buildFilePickerTypes(kind),
        excludeAcceptAllOption: false,
      });
      if (!fileHandle) return { status: 'canceled' };
      const file = await fileHandle.getFile();
      return { status: 'picked', file };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'canceled' };
      }
      onFallbackInput();
      return { status: 'fallback-input' };
    }
  }

  if (strategy === 'electron-dialog' && window.vellumDesktop?.openDocumentFile) {
    const res = await window.vellumDesktop.openDocumentFile({ kind });
    if (res.canceled) {
      return { status: 'canceled' };
    }
    const bytesCopy = res.data.slice();
    const file = new File([bytesCopy.buffer], res.name, { type: res.mimeType });
    return { status: 'picked', file };
  }

  onFallbackInput();
  return { status: 'fallback-input' };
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
