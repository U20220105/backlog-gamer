// El sandbox de Electron carga el preload como CommonJS.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("backlogDesktop", {
  request: (action) => ipcRenderer.invoke("backlog:request", action),
});
