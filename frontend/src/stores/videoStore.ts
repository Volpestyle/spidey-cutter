import { create } from "zustand";
import type {
  Video,
  VideoInfo,
  Highlight,
  HitMarker,
  AnalysisResult,
  ProgressEvent,
  Clip,
  AnalysisParams,
  HighlightSnapshot,
  FrameResult,
} from "../types";
import { apiFetch, apiPost, apiPut, apiDelete } from "../api/client";

const DEFAULT_ANALYSIS_PARAMS: AnalysisParams = {
  padding_secs: 15,
  frame_interval: 2,
  merge_gap: 45,
  highlight_thresh: 6,
  audio_multiplier: 2.2,
};

const MAX_HISTORY = 50;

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
  analysisError: string | null;
  startAnalysis: (model: string) => Promise<string>;
  cancelAnalysis: () => Promise<void>;
  setProgress: (p: ProgressEvent | null) => void;
  setAnalysisDone: (result: AnalysisResult) => void;
  setAnalysisRunning: (running: boolean) => void;
  setAnalysisError: (msg: string | null) => void;

  // Highlights
  highlights: Highlight[];
  hitMarkers: HitMarker[];
  originalHighlights: Highlight[];
  setHighlights: (h: Highlight[]) => void;
  setHitMarkers: (m: HitMarker[]) => void;
  updateHighlight: (idx: number, h: Highlight) => void;
  saveHighlights: () => Promise<void>;
  loadHighlights: () => Promise<void>;

  // Undo/redo
  highlightHistory: HighlightSnapshot[];
  historyIndex: number;
  pushHighlightSnapshot: (description: string) => void;
  undo: () => void;
  redo: () => void;
  resetHighlightsToAnalysis: () => void;

  // Upload progress
  uploadProgress: number | null;
  uploadFilename: string | null;
  setUploadProgress: (progress: number | null, filename?: string | null) => void;

  // Analysis params
  analysisParams: AnalysisParams;
  setAnalysisParams: (params: Partial<AnalysisParams>) => void;

  // Sidebar
  sidebarOpen: boolean;
  toggleSidebar: () => void;

  // Reel coordination
  reelPlaying: boolean;
  setReelPlaying: (playing: boolean) => void;

  // Frame results (for hit marker tooltips)
  frameResults: Record<number, FrameResult>;
  addFrameResult: (timestamp: number, result: FrameResult) => void;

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
    set({
      selectedVideo: v,
      highlights: [],
      hitMarkers: [],
      videoInfo: null,
      originalHighlights: [],
      highlightHistory: [],
      historyIndex: -1,
      analysisError: null,
      frameResults: {},
    });
    const info = await apiFetch<VideoInfo>(`/videos/${v.id}/info`);
    set({ videoInfo: info });
    get().loadHighlights();
  },

  analysisJobId: null,
  analysisProgress: null,
  analysisRunning: false,
  analysisError: null,

  async startAnalysis(model: string) {
    const v = get().selectedVideo;
    if (!v) throw new Error("No video selected");
    const params = get().analysisParams;
    const res = await apiPost<{ job_id: string }>("/analysis/start", {
      video_id: v.id,
      model,
      ...params,
    });
    set({
      analysisJobId: res.job_id,
      analysisRunning: true,
      analysisProgress: null,
      analysisError: null,
      frameResults: {},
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
    const fr = get().frameResults;
    const markers: HitMarker[] = [
      ...result.visual_hits.map((t) => ({
        timestamp: t,
        source: "visual" as const,
        result: fr[t],
      })),
      ...result.audio_hits.map((t) => ({
        timestamp: t,
        source: "audio" as const,
      })),
    ];
    const firstSnapshot: HighlightSnapshot = {
      highlights: result.highlights,
      description: "Analysis result",
    };
    set({
      highlights: result.highlights,
      hitMarkers: markers,
      originalHighlights: [...result.highlights],
      highlightHistory: [firstSnapshot],
      historyIndex: 0,
      analysisRunning: false,
      analysisProgress: null,
    });
  },

  setAnalysisRunning(running) {
    set({ analysisRunning: running });
  },

  setAnalysisError(msg) {
    set({ analysisError: msg });
  },

  highlights: [],
  hitMarkers: [],
  originalHighlights: [],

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
      const firstSnapshot: HighlightSnapshot = {
        highlights: data.highlights,
        description: "Loaded highlights",
      };
      set({
        highlights: data.highlights,
        hitMarkers: markers,
        originalHighlights: [...data.highlights],
        highlightHistory: [firstSnapshot],
        historyIndex: 0,
      });
    }
  },

  // Undo/redo
  highlightHistory: [],
  historyIndex: -1,

  pushHighlightSnapshot(description) {
    const { highlightHistory, historyIndex, highlights } = get();
    // Truncate any future states
    const trimmed = highlightHistory.slice(0, historyIndex + 1);
    const snapshot: HighlightSnapshot = {
      highlights: highlights.map((h) => ({ ...h })),
      description,
    };
    trimmed.push(snapshot);
    // Cap at MAX_HISTORY
    if (trimmed.length > MAX_HISTORY) trimmed.shift();
    set({
      highlightHistory: trimmed,
      historyIndex: trimmed.length - 1,
    });
  },

  undo() {
    const { highlightHistory, historyIndex } = get();
    if (historyIndex <= 0) return;
    const newIdx = historyIndex - 1;
    set({
      highlights: highlightHistory[newIdx].highlights.map((h) => ({ ...h })),
      historyIndex: newIdx,
    });
  },

  redo() {
    const { highlightHistory, historyIndex } = get();
    if (historyIndex >= highlightHistory.length - 1) return;
    const newIdx = historyIndex + 1;
    set({
      highlights: highlightHistory[newIdx].highlights.map((h) => ({ ...h })),
      historyIndex: newIdx,
    });
  },

  resetHighlightsToAnalysis() {
    const { originalHighlights } = get();
    if (!originalHighlights.length) return;
    set({ highlights: originalHighlights.map((h) => ({ ...h })) });
    get().pushHighlightSnapshot("Reset to analysis");
  },

  // Upload progress
  uploadProgress: null,
  uploadFilename: null,

  setUploadProgress(progress, filename) {
    set({
      uploadProgress: progress,
      ...(filename !== undefined ? { uploadFilename: filename } : {}),
    });
  },

  // Analysis params
  analysisParams: { ...DEFAULT_ANALYSIS_PARAMS },

  setAnalysisParams(params) {
    set({ analysisParams: { ...get().analysisParams, ...params } });
  },

  // Sidebar
  sidebarOpen: true,

  toggleSidebar() {
    set({ sidebarOpen: !get().sidebarOpen });
  },

  // Reel coordination
  reelPlaying: false,

  setReelPlaying(playing) {
    set({ reelPlaying: playing });
  },

  // Frame results
  frameResults: {},

  addFrameResult(timestamp, result) {
    set({ frameResults: { ...get().frameResults, [timestamp]: result } });
  },

  // Clips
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
