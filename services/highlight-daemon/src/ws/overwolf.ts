import type { WebSocketServer } from "ws";
import type { IncomingMessage } from "node:http";
import { OverwolfForwardedMessageSchema } from "@ghs/shared";
import type { IngestedEvent } from "@ghs/shared";

export type OnOverwolfEvent = (msg: IngestedEvent) => void;

export function attachOverwolfWs(
  wss: WebSocketServer,
  path: string,
  onEvent: OnOverwolfEvent,
  sessionIdProvider: () => string | null,
  offsetProvider: (tEpochMs: number) => number | undefined
) {
  wss.on("connection", (ws, req: IncomingMessage) => {
    if (!req.url?.startsWith(path)) {
      try { ws.close(); } catch {}
      return;
    }

    ws.on("message", (buf) => {
      try {
        const raw = JSON.parse(buf.toString());
        const parsed = OverwolfForwardedMessageSchema.safeParse(raw);
        if (!parsed.success) return;

        const sessionId = sessionIdProvider();
        if (!sessionId) return;

        const tEpochMs = parsed.data.t;
        const offsetSec = offsetProvider(tEpochMs);

        const ev: IngestedEvent = {
          sessionId,
          tEpochMs,
          offsetSec,
          source: "overwolf",
          kind: parsed.data.kind,
          name: parsed.data.name,
          data: parsed.data.data ?? {}
        };

        onEvent(ev);
      } catch {
        // ignore
      }
    });
  });
}
