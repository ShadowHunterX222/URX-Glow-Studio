const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('urxDesktop', Object.freeze({
  isDesktop: true,
  getScreenSources: () => ipcRenderer.invoke('urx:list-screen-sources'),
  selectScreenSource: sourceId => ipcRenderer.invoke('urx:select-screen-source', sourceId)
}));
