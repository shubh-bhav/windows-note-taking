import { Notebook } from '../types/notebook';
import {
  VellumDesktopBridge,
  arrayBufferToBase64,
  base64ToArrayBuffer,
} from './storage';

export type TauriInvokeFn = <T = unknown>(
  cmd: string,
  args?: Record<string, unknown>
) => Promise<T>;

export interface TauriWindowLike {
  vellumDesktop?: VellumDesktopBridge;
  __TAURI_INTERNALS__?: {
    invoke?: TauriInvokeFn;
  };
  __TAURI__?: {
    core?: {
      invoke?: TauriInvokeFn;
    };
  };
}

interface TauriPdfAssetResponse {
  id: string;
  name: string;
  dataBase64: string;
}

interface TauriOpenDocumentResponse {
  canceled: boolean;
  filePath?: string;
  name?: string;
  mimeType?: string;
  dataBase64?: string;
}

function uint8ToPlainBase64(bytes: Uint8Array): string {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return arrayBufferToBase64(copy);
}

export function getTauriInvoke(win?: TauriWindowLike): TauriInvokeFn | null {
  const target = win ?? (typeof window !== 'undefined' ? (window as TauriWindowLike) : undefined);
  if (!target) return null;
  if (typeof target.__TAURI__?.core?.invoke === 'function') {
    return target.__TAURI__.core.invoke.bind(target.__TAURI__.core);
  }
  if (typeof target.__TAURI_INTERNALS__?.invoke === 'function') {
    return target.__TAURI_INTERNALS__.invoke.bind(target.__TAURI_INTERNALS__);
  }
  return null;
}

export function isTauriRuntime(win?: TauriWindowLike): boolean {
  return getTauriInvoke(win) !== null;
}

export function createTauriDesktopBridge(invoke: TauriInvokeFn): VellumDesktopBridge {
  return {
    isDesktop: true,
    getStorageInfo: () =>
      invoke<{ mode: 'default' | 'folder'; folderPath: string | null }>('get_storage_info'),
    chooseStorageFolder: () =>
      invoke<{ canceled: boolean; folderPath: string | null }>('choose_storage_folder'),
    resetStorageFolder: () =>
      invoke<{ mode: 'default' | 'folder'; folderPath: string | null }>('reset_storage_folder'),
    openStorageFolder: () => invoke<boolean>('open_storage_folder'),
    listNotebooks: () => invoke<Notebook[]>('list_notebooks'),
    saveNotebook: (notebook) => invoke<void>('save_notebook', { notebook }),
    deleteNotebook: (id) => invoke<void>('delete_notebook', { id }),
    savePdfAsset: (asset) =>
      invoke<void>('save_pdf_asset', {
        payload: {
          id: asset.id,
          name: asset.name,
          dataBase64: uint8ToPlainBase64(asset.data),
        },
      }),
    getPdfAsset: async (id) => {
      const res = await invoke<TauriPdfAssetResponse | null>('get_pdf_asset', { id });
      if (!res) return undefined;
      return {
        id: res.id,
        name: res.name,
        data: new Uint8Array(base64ToArrayBuffer(res.dataBase64)),
      };
    },
    getMeta: async <T = unknown>(key: string) => {
      const res = await invoke<T | null>('get_meta', { key });
      return res === null ? undefined : res;
    },
    setMeta: (key, value) => invoke<void>('set_meta', { key, value }),
    saveExportFile: (payload) => {
      const isText = typeof payload.data === 'string';
      return invoke<{ canceled: boolean; filePath: string | null }>('save_export_file', {
        payload: {
          kind: payload.kind,
          suggestedName: payload.suggestedName,
          ...(isText
            ? { textData: payload.data as string }
            : { dataBase64: uint8ToPlainBase64(payload.data as Uint8Array) }),
        },
      });
    },
    openDocumentFile: async (payload) => {
      const res = await invoke<TauriOpenDocumentResponse>('open_document_file', { payload });
      if (
        res.canceled ||
        !res.filePath ||
        !res.name ||
        !res.mimeType ||
        typeof res.dataBase64 !== 'string'
      ) {
        return { canceled: true };
      }
      return {
        canceled: false,
        filePath: res.filePath,
        name: res.name,
        mimeType: res.mimeType,
        data: new Uint8Array(base64ToArrayBuffer(res.dataBase64)),
      };
    },
    vault: {
      setup: (payload) => invoke('vault_setup', { payload }),
      unlock: (payload) => invoke<string>('vault_unlock', { payload }),
      encryptSession: (payload) => invoke('vault_encrypt_session', { payload }),
      changePassword: (payload) =>
        invoke<{ payloadJson: string; record: unknown }>('vault_change_password', { payload }),
      lock: () => invoke<void>('vault_lock'),
    },
  };
}

/**
 * Installs the Tauri v2 adapter onto `window.vellumDesktop` when running inside
 * Lekhan_rust, leaving Electron preload and browser/PWA runtimes untouched.
 */
export function installTauriDesktopBridge(win?: TauriWindowLike): boolean {
  const target = win ?? (typeof window !== 'undefined' ? (window as TauriWindowLike) : undefined);
  if (!target) return false;
  if (target.vellumDesktop) return false;
  const invoke = getTauriInvoke(target);
  if (!invoke) return false;
  target.vellumDesktop = createTauriDesktopBridge(invoke);
  return true;
}
