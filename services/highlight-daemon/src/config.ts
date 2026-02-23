export interface DaemonConfig {
  port: number;
  host: string;
  libraryDir: string;

  overwolfWsPath: string;
  uiWsPath: string;

  // OBS WebSocket (future)
  obs?: {
    host: string;
    port: number;
    password?: string;
  };
}

export function loadConfig(): DaemonConfig {
  return {
    host: process.env.GHS_HOST ?? "127.0.0.1",
    port: Number(process.env.GHS_PORT ?? "27123"),
    libraryDir: process.env.GHS_LIBRARY_DIR ?? "library",
    overwolfWsPath: "/overwolf",
    uiWsPath: "/ui",
    obs: {
      host: process.env.GHS_OBS_HOST ?? "127.0.0.1",
      port: Number(process.env.GHS_OBS_PORT ?? "4455"),
      password: process.env.GHS_OBS_PASSWORD
    }
  };
}
