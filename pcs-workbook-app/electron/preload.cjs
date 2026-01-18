const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("workbookApi", {
  initWorkbook: (payload) => ipcRenderer.invoke("workbook:init", payload),
  openWorkbook: () => ipcRenderer.invoke("workbook:open"),
  saveWorkbook: (payload) => ipcRenderer.invoke("workbook:save", payload),
  saveWorkbookAs: (payload) => ipcRenderer.invoke("workbook:saveAs", payload),
  releaseLock: () => ipcRenderer.invoke("workbook:releaseLock"),
});
