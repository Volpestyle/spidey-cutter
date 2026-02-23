import OBSWebSocket from "obs-websocket-js";

export interface ObsConfig {
  host: string;
  port: number;
  password?: string;
}

export interface ObsCallbacks {
  onRecordStateChanged: (payload: {
    outputActive: boolean;
    outputState: string;
    outputPath?: string | null;
    tEpochMs: number;
  }) => void;
  onError?: (err: unknown) => void;
}

export async function startObsClient(cfg: ObsConfig, cb: ObsCallbacks) {
  const obs = new OBSWebSocket();
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleReconnect = () => {
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, 5000);
  };

  const connect = async () => {
    try {
      await obs.connect(`ws://${cfg.host}:${cfg.port}`, cfg.password);
      const state = (await obs.call("GetRecordStatus").catch(() => null)) as any;
      if (state?.outputActive) {
        cb.onRecordStateChanged({
          outputActive: true,
          outputState: String(state.outputState ?? "OBS_WEBSOCKET_OUTPUT_STARTED"),
          outputPath: state.outputPath ?? null,
          tEpochMs: Date.now()
        });
      }
    } catch (err) {
      cb.onError?.(err);
      scheduleReconnect();
    }
  };

  obs.on("RecordStateChanged", (data: any) => {
    cb.onRecordStateChanged({
      outputActive: Boolean(data.outputActive),
      outputState: String(data.outputState ?? ""),
      outputPath: data.outputPath ?? null,
      tEpochMs: Date.now()
    });
  });

  obs.on("ConnectionClosed", () => {
    scheduleReconnect();
  });

  obs.on("ConnectionError", (err) => {
    cb.onError?.(err);
    scheduleReconnect();
  });

  await connect();
  return obs;
}
