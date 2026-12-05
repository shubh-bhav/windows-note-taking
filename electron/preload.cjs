const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vellumDesktop', {
  isDesktop: true,
  getStorageInfo: () => ipcRenderer.invoke('vellum:storage:getInfo'),
  chooseStorageFolder: () => ipcRenderer.invoke('vellum:storage:chooseFolder'),
  resetStorageFolder: () => ipcRenderer.invoke('vellum:storage:resetFolder'),
  openStorageFolder: () => ipcRenderer.invoke('vellum:storage:openFolder'),
  listNotebooks: () => ipcRenderer.invoke('vellum:storage:listNotebooks'),
  saveNotebook: (notebook) => ipcRenderer.invoke('vellum:storage:saveNotebook', notebook),
  deleteNotebook: (id) => ipcRenderer.invoke('vellum:storage:deleteNotebook', id),
  savePdfAsset: (asset) => ipcRenderer.invoke('vellum:storage:savePdfAsset', asset),
  getPdfAsset: (id) => ipcRenderer.invoke('vellum:storage:getPdfAsset', id),
  getMeta: (key) => ipcRenderer.invoke('vellum:storage:getMeta', key),
  setMeta: (key, value) => ipcRenderer.invoke('vellum:storage:setMeta', key, value),
  saveExportFile: (payload) => ipcRenderer.invoke('vellum:file:saveExport', payload),
  openDocumentFile: (payload) => ipcRenderer.invoke('vellum:file:openDocument', payload),
});
