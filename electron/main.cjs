const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, dialog, ipcMain, Menu, protocol, shell } = require('electron');
const { getAssetMimeType, resolveAppAssetPath } = require('./assetResolver.cjs');
const {
  atomicWriteExportFile,
  createFolderStorage,
  readStorageConfig,
  resolveInitialDialogDir,
  sanitizeExportFilename,
  writeStorageConfig,
} = require('./storageManager.cjs');

const APP_SCHEME = 'app';
const APP_HOST = 'vellum-note';
const DIST_DIR = path.join(__dirname, '..', 'dist');
const ICON_PATH = path.join(
  __dirname,
  '..',
  'public',
  process.platform === 'win32' ? 'win-icon.ico' : 'pwa-512x512.png'
);
const PRELOAD_PATH = path.join(__dirname, 'preload.cjs');

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

app.setName('Lekhan');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.lekhan.app');
}

let mainWindow = null;

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 720,
    minHeight: 540,
    show: false,
    title: 'Lekhan',
    backgroundColor: '#110d08',
    autoHideMenuBar: true,
    icon: ICON_PATH,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.show();
    }
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    if (details.reason !== 'clean-exit' && !win.isDestroyed()) {
      win.reload();
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        shell.openExternal(url).catch(() => {});
      }
    } catch {
      // ignore invalid external URLs
    }
    return { action: 'deny' };
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    win.loadURL(devUrl);
  } else {
    win.loadURL(`${APP_SCHEME}://${APP_HOST}/index.html`);
  }

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  mainWindow = win;
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);

    protocol.handle(APP_SCHEME, async (request) => {
      const filePath = resolveAppAssetPath(DIST_DIR, request.url);
      const isImmutableAsset = filePath.includes(`${path.sep}assets${path.sep}`);
      try {
        const data = await fs.promises.readFile(filePath);
        return new Response(data, {
          status: 200,
          headers: {
            'content-type': getAssetMimeType(filePath),
            'cache-control': isImmutableAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
          },
        });
      } catch {
        return new Response('Asset not found', { status: 404 });
      }
    });

    const storageConfigPath = path.join(app.getPath('userData'), 'storage-config.json');
    let customFolderPath = readStorageConfig(storageConfigPath).customFolderPath;
    let folderStore = customFolderPath ? createFolderStorage(customFolderPath) : null;
    let isQuittingWithFlush = false;

    app.on('before-quit', (event) => {
      if (folderStore && !isQuittingWithFlush) {
        event.preventDefault();
        isQuittingWithFlush = true;
        folderStore
          .flushAll()
          .catch(() => {})
          .finally(() => {
            app.quit();
          });
      }
    });

    const getActiveStore = () => {
      if (!folderStore) {
        throw new Error('Custom storage folder is not active');
      }
      return folderStore;
    };

    ipcMain.handle('vellum:storage:getInfo', async () => ({
      mode: folderStore ? 'folder' : 'default',
      folderPath: customFolderPath,
    }));

    ipcMain.handle('vellum:storage:chooseFolder', async () => {
      const targetWin = mainWindow && !mainWindow.isDestroyed() ? mainWindow : BrowserWindow.getFocusedWindow();
      const result = await dialog.showOpenDialog(targetWin || undefined, {
        title: 'Choose Lekhan Storage Folder',
        buttonLabel: 'Use This Folder',
        defaultPath: resolveInitialDialogDir(customFolderPath, app.getPath('documents')),
        properties: ['openDirectory', 'createDirectory'],
      });
      if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
        return { canceled: true, folderPath: customFolderPath };
      }
      const chosen = path.resolve(result.filePaths[0]);
      const nextStore = createFolderStorage(chosen);
      await nextStore.ensureDirs();
      customFolderPath = chosen;
      folderStore = nextStore;
      await writeStorageConfig(storageConfigPath, chosen);
      return { canceled: false, folderPath: chosen };
    });

    ipcMain.handle('vellum:storage:resetFolder', async () => {
      customFolderPath = null;
      folderStore = null;
      await writeStorageConfig(storageConfigPath, null);
      return { mode: 'default', folderPath: null };
    });

    ipcMain.handle('vellum:storage:openFolder', async () => {
      const target = customFolderPath || app.getPath('userData');
      await shell.openPath(target);
      return true;
    });

    ipcMain.handle('vellum:storage:listNotebooks', async () => getActiveStore().listNotebooks());
    ipcMain.handle('vellum:storage:saveNotebook', async (_event, notebook) =>
      getActiveStore().saveNotebook(notebook)
    );
    ipcMain.handle('vellum:storage:deleteNotebook', async (_event, id) =>
      getActiveStore().deleteNotebook(id)
    );
    ipcMain.handle('vellum:storage:savePdfAsset', async (_event, asset) =>
      getActiveStore().savePdfAsset(asset)
    );
    ipcMain.handle('vellum:storage:getPdfAsset', async (_event, id) =>
      getActiveStore().getPdfAsset(id)
    );
    ipcMain.handle('vellum:storage:getMeta', async (_event, key) => getActiveStore().getMeta(key));
    ipcMain.handle('vellum:storage:setMeta', async (_event, key, value) =>
      getActiveStore().setMeta(key, value)
    );

    ipcMain.handle('vellum:file:saveExport', async (_event, payload) => {
      if (!payload || (payload.kind !== 'pdf' && payload.kind !== 'note')) {
        throw new Error('Unsupported export kind');
      }
      const ext = payload.kind === 'pdf' ? '.pdf' : '.note';
      const safeName = sanitizeExportFilename(payload.suggestedName, ext);
      const initialDir = resolveInitialDialogDir(customFolderPath, app.getPath('documents'));
      const targetWin = mainWindow && !mainWindow.isDestroyed() ? mainWindow : BrowserWindow.getFocusedWindow();
      const result = await dialog.showSaveDialog(targetWin || undefined, {
        title: payload.kind === 'pdf' ? 'Export PDF' : 'Save Notebook Backup (.note)',
        buttonLabel: payload.kind === 'pdf' ? 'Export PDF' : 'Save .note',
        defaultPath: path.join(initialDir, safeName),
        filters:
          payload.kind === 'pdf'
            ? [{ name: 'PDF Document', extensions: ['pdf'] }]
            : [{ name: 'Lekhan Backup', extensions: ['note', 'json'] }],
      });

      if (result.canceled || !result.filePath) {
        return { canceled: true, filePath: null };
      }

      const finalPath = path.extname(result.filePath)
        ? result.filePath
        : `${result.filePath}${ext}`;
      const savedPath = await atomicWriteExportFile(finalPath, payload.data);
      return { canceled: false, filePath: savedPath };
    });

    ipcMain.handle('vellum:file:openDocument', async (_event, payload) => {
      const kind = payload?.kind;
      if (kind !== 'pdf' && kind !== 'note' && kind !== 'image') {
        throw new Error('Unsupported document kind');
      }
      const initialDir = resolveInitialDialogDir(customFolderPath, app.getPath('documents'));
      const targetWin = mainWindow && !mainWindow.isDestroyed() ? mainWindow : BrowserWindow.getFocusedWindow();
      const filters =
        kind === 'pdf'
          ? [{ name: 'PDF Documents', extensions: ['pdf'] }]
          : kind === 'note'
            ? [{ name: 'Lekhan Backups', extensions: ['note', 'json'] }]
            : [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }];
      const title =
        kind === 'pdf'
          ? 'Open PDF Document'
          : kind === 'note'
            ? 'Import .note Backup'
            : 'Insert Image';

      const result = await dialog.showOpenDialog(targetWin || undefined, {
        title,
        defaultPath: initialDir,
        properties: ['openFile'],
        filters,
      });

      if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
        return { canceled: true };
      }

      const filePath = path.resolve(result.filePaths[0]);
      const data = await fs.promises.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const mimeType =
        kind === 'pdf'
          ? 'application/pdf'
          : kind === 'note'
            ? 'application/json'
            : ext === '.png'
              ? 'image/png'
              : ext === '.webp'
                ? 'image/webp'
                : ext === '.gif'
                  ? 'image/gif'
                  : 'image/jpeg';

      return {
        canceled: false,
        filePath,
        name: path.basename(filePath),
        mimeType,
        data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
      };
    });

    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
