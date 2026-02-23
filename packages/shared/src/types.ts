export type IsoDateString = string;

export type SessionStatus =
  | "idle"
  | "recording"
  | "stopping"
  | "postprocess"
  | "error"
  | "finalized";

export interface Session {
  id: string;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
  status: SessionStatus;

  rawPath?: string;          // OBS outputPath when known
  rawBytes?: number;
  rawDurationSec?: number;

  proxyPath?: string;
  archivePath?: string;

  gameTitle?: string;
  character?: string;

  obs?: {
    profile?: string;
    scene?: string;
    collection?: string;
  };

  notes?: string;
}

export type EventSource = "overwolf" | "obs" | "daemon";

export interface IngestedEvent {
  sessionId: string;
  tEpochMs: number;          // event timestamp in epoch ms
  offsetSec?: number;        // computed offset within recording, if available
  source: EventSource;
  kind: "event" | "info";
  name: string;              // e.g. kill, death, match_start
  data: Record<string, unknown>;
}

export interface HighlightCandidate {
  id: string;
  sessionId: string;
  startSec: number;
  endSec: number;
  score: number;
  tags: string[];
  triggerEvent?: {
    name: string;
    tEpochMs: number;
    offsetSec?: number;
  };
}

export interface ExportRequest {
  sessionId: string;
  items: Array<{
    id: string;
    startSec: number;
    endSec: number;
    label?: string;
  }>;
  format: "mp4" | "mkv";
  mode: "accurate" | "fast";
  videoCodec?: "h264" | "hevc";
  crf?: number;
  preset?: string;
  padding?: { preSec: number; postSec: number };
  makeCompilation?: boolean;
}

export interface JobProgress {
  jobId: string;
  status: "queued" | "running" | "succeeded" | "failed" | "canceled";
  message?: string;
  percent?: number; // 0-100 best-effort
}
