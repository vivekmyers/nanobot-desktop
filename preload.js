'use strict';
const { contextBridge, ipcRenderer } = require('electron');
if (location.protocol === 'file:' && location.pathname.endsWith('/launcher.html')) {
  contextBridge.exposeInMainWorld('desktop', {
    local: () => ipcRenderer.invoke('desktop:local'),
    connect: (url) => ipcRenderer.invoke('desktop:connect', url),
  });
}
