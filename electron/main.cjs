const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, dialog, ipcMain, Menu, protocol, shell } = require('electron');
const { getAssetMimeType, resolveAppAssetPath } = require('./assetResolver.cjs');
const {
  createFolderStorage,
  readStorageConfig,
  writeStorageConfig,
} = require('./storageManager.cjs');

const APP_SCHEME = 'app';
const APP_HOST = 'vellum-note';
const DIST_DIR = path.join(__dirname, '..', 'dist');
const ICON_PATH = path.join(__dirname, '..', 'public', 'pwa-512x512.png');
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

app.setName('Vellum Note');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.vellumnote.app');
}

let mainWindow = null;

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 720,
    minHeight: 540,
    title: 'Vellum Note',
    backgroundColor: '#0a0c10',
    autoHideMenuBar: true,
    icon: ICON_PATH,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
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
      try {
        const data = await fs.promises.readFile(filePath);
        return new Response(data, {
          status: 200,
          headers: {
            'content-type': getAssetMimeType(filePath),
            'cache-control': 'no-cache',
          },
        });
      } catch {
        return new Response('Asset not found', { status: 404 });
      }
    });

    const storageConfigPath = path.join(app.getPath('userData'), 'storage-config.json');
    let customFolderPath = readStorageConfig(storageConfigPath).customFolderPath;
    let folderStore = customFolderPath ? createFolderStorage(customFolderPath) : null;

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
        title: 'Choose Vellum Note Storage Folder',
        buttonLabel: 'Use This Folder',
        defaultPath: customFolderPath || app.getPath('documents'),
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
