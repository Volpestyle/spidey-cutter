import { contextBridge } from "electron";

contextBridge.exposeInMainWorld("ghsDesktop", {
  platform: process.platform,
  versions: process.versions,
});
