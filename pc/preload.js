const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('escritorio', { salir: () => ipcRenderer.send('salir'), pantallaCompleta: () => ipcRenderer.send('pantalla') });
