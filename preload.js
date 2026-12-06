const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('urxDesktop', Object.freeze({ isDesktop: true }));
