export interface Video {
  id: string;
  filename: string;
  path: string;
  size: number;
}

export interface VideoInfo {
  duration: number;
  size: number;
  video_codec: string;
  width: number;
  height: number;
  filename: string;
}

export interface Highlight {
  start: number;
  end: number;
}

export interface FrameResult {
  score: number;
  type: string;
  reason: string;
}

export interface HitMarker {
  timestamp: number;
  source: "visual" | "audio";
  result?: FrameResult;
}

export interface AnalysisResult {
  audio_hits: number[];
  visual_hits: number[];
  all_hits: number[];
  highlights: Highlight[];
  duration: number;
  model: string;
}

export interface ProgressEvent {
  phase: string;
  current: number;
  total: number;
  detail: string | Record<string, unknown>;
}

export interface Clip {
  id: string;
  filename: string;
  path: string;
  size: number;
}

export interface ModelInfo {
  label: string;
  type: string;
  description?: string;
  speed?: string;
  cost?: string;
  recommended?: boolean;
}

export interface AnalysisParams {
  padding_secs: number;
  frame_interval: number;
  merge_gap: number;
  highlight_thresh: number;
  audio_multiplier: number;
}

export interface HighlightSnapshot {
  highlights: Highlight[];
  description: string;
}
