const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("pikoDesktop", {
  isElectron: true,
  platform: process.platform,
});
