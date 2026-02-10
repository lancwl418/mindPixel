const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('innerOffice', {
  onSignalsUpdate: (callback) => {
    ipcRenderer.on('signals:update', (_event, data) => callback(data));
  },
});
