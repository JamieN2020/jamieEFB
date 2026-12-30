// Gives the EFB page read-only access to the PDFs in the documents folder, and nothing else.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jamieDesktop', {
  listDocuments: () => ipcRenderer.invoke('documents:list'),
  readDocument: (name) => ipcRenderer.invoke('documents:read', String(name)),
  openDocuments: () => ipcRenderer.invoke('documents:open'),
});
