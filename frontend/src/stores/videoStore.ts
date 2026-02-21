import { create } from "zustand";
import type {
  Video,
  VideoInfo,
  Highlight,
  HitMarker,
  AnalysisResult,
  ProgressEvent,
  Clip,
} from "../types";
import { apiFetch, apiPost, apiPut, apiDelete } from "../api/client";

interface VideoStore {
  // Video list
  videos: Video[];
  loadingVideos: boolean;
  fetchVideos: () => Promise<void>;

  // Selected video
  selectedVideo: Video | null;
  videoInfo: VideoInfo | null;
  selectVideo: (v: Video) => Promise<void>;

  // Analysis
  analysisJobId: string | null;
  analysisProgress: ProgressEvent | null;
  analysisRunning: boolean;
  startAnalysis: (model: string) => Promise<string>;
  cancelAnalysis: () => Promise<void>;
  setProgress: (p: ProgressEvent | null) => void;
  setAnalysisDone: (result: AnalysisResult) => void;
  setAnalysisRunning: (running: boolean) => void;

  // Highlights
  highlights: Highlight[];
  hitMarkers: HitMarker[];
  setHighlights: (h: Highlight[]) => void;
  setHitMarkers: (m: HitMarker[]) => void;
  updateHighlight: (idx: number, h: Highlight) => void;
  saveHighlights: () => Promise<void>;
  loadHighlights: () => Promise<void>;

  // Clips
  clips: Clip[];
  cutting: boolean;
  cutClips: () => Promise<void>;
  fetchClips: () => Promise<void>;
}

export const useVideoStore = create<VideoStore>((set, get) => ({
  videos: [],
  loadingVideos: false,

  async fetchVideos() {
    set({ loadingVideos: true });
    const videos = await apiFetch<Video[]>("/videos");
    set({ videos, loadingVideos: false });
  },

  selectedVideo: null,
  videoInfo: null,

  async selectVideo(v: Video) {
    set({ selectedVideo: v, highlights: [], hitMarkers: [], videoInfo: null });
    const info = await apiFetch<VideoInfo>(`/videos/${v.id}/info`);
    set({ videoInfo: info });
    get().loadHighlights();
  },

  analysisJobId: null,
  analysisProgress: null,
  analysisRunning: false,

  async startAnalysis(model: string) {
    const v = get().selectedVideo;
    if (!v) throw new Error("No video selected");
    const res = await apiPost<{ job_id: string }>("/analysis/start", {
      video_id: v.id,
      model,
    });
    set({
      analysisJobId: res.job_id,
      analysisRunning: true,
      analysisProgress: null,
    });
    return res.job_id;
  },

  async cancelAnalysis() {
    const jobId = get().analysisJobId;
    if (!jobId) return;
    try {
      await apiDelete(`/analysis/${jobId}`);
    } catch {
      // Job may already be finished — ignore
    }
    set({ analysisRunning: false, analysisProgress: null, analysisJobId: null });
  },

  setProgress(p) {
    set({ analysisProgress: p });
  },

  setAnalysisDone(result) {
    const markers: HitMarker[] = [
      ...result.visual_hits.map((t) => ({
        timestamp: t,
        source: "visual" as const,
      })),
      ...result.audio_hits.map((t) => ({
        timestamp: t,
        source: "audio" as const,
      })),
    ];
    set({
      highlights: result.highlights,
      hitMarkers: markers,
      analysisRunning: false,
      analysisProgress: null,
    });
  },

  setAnalysisRunning(running) {
    set({ analysisRunning: running });
  },

  highlights: [],
  hitMarkers: [],

  setHighlights(h) {
    set({ highlights: h });
  },

  setHitMarkers(m) {
    set({ hitMarkers: m });
  },

  updateHighlight(idx, h) {
    const highlights = [...get().highlights];
    highlights[idx] = h;
    set({ highlights });
  },

  async saveHighlights() {
    const v = get().selectedVideo;
    if (!v) return;
    await apiPut(`/videos/${v.id}/highlights`, {
      highlights: get().highlights,
    });
  },

  async loadHighlights() {
    const v = get().selectedVideo;
    if (!v) return;
    const data = await apiFetch<AnalysisResult>(`/videos/${v.id}/highlights`);
    if (data.highlights?.length) {
      const markers: HitMarker[] = [
        ...(data.visual_hits || []).map((t) => ({
          timestamp: t,
          source: "visual" as const,
        })),
        ...(data.audio_hits || []).map((t) => ({
          timestamp: t,
          source: "audio" as const,
        })),
      ];
      set({ highlights: data.highlights, hitMarkers: markers });
    }
  },

  clips: [],
  cutting: false,

  async cutClips() {
    const v = get().selectedVideo;
    if (!v) return;
    set({ cutting: true });
    await apiPost(`/videos/${v.id}/cut`, {
      highlights: get().highlights,
    });
    set({ cutting: false });
    get().fetchClips();
  },

  async fetchClips() {
    const clips = await apiFetch<Clip[]>("/clips");
    set({ clips });
  },
}));
