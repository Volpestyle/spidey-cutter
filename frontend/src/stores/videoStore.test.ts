import { describe, it, expect, beforeEach, vi } from "vitest";
import { useVideoStore } from "./videoStore";

// Mock the API client so store methods don't make real network requests
vi.mock("../api/client", () => ({
  apiFetch: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn().mockResolvedValue({}),
}));

describe("videoStore", () => {
  beforeEach(() => {
    // Reset store to initial state between tests
    useVideoStore.setState({
      videos: [],
      loadingVideos: false,
      selectedVideo: null,
      videoInfo: null,
      analysisJobId: null,
      analysisProgress: null,
      analysisRunning: false,
      highlights: [],
      hitMarkers: [],
      clips: [],
      cutting: false,
    });
  });

  it("has correct initial state", () => {
    const state = useVideoStore.getState();
    expect(state.videos).toEqual([]);
    expect(state.loadingVideos).toBe(false);
    expect(state.selectedVideo).toBeNull();
    expect(state.analysisJobId).toBeNull();
    expect(state.analysisRunning).toBe(false);
    expect(state.analysisProgress).toBeNull();
    expect(state.highlights).toEqual([]);
    expect(state.hitMarkers).toEqual([]);
  });

  it("setProgress updates analysisProgress", () => {
    const progress = { phase: "visual", current: 5, total: 100, detail: "frame 5" };
    useVideoStore.getState().setProgress(progress);
    expect(useVideoStore.getState().analysisProgress).toEqual(progress);
  });

  it("setProgress(null) clears progress", () => {
    useVideoStore.getState().setProgress({ phase: "visual", current: 1, total: 10, detail: "" });
    useVideoStore.getState().setProgress(null);
    expect(useVideoStore.getState().analysisProgress).toBeNull();
  });

  it("setAnalysisRunning toggles running state", () => {
    useVideoStore.getState().setAnalysisRunning(true);
    expect(useVideoStore.getState().analysisRunning).toBe(true);

    useVideoStore.getState().setAnalysisRunning(false);
    expect(useVideoStore.getState().analysisRunning).toBe(false);
  });

  it("setAnalysisDone populates highlights and hit markers", () => {
    const result = {
      audio_hits: [10, 20],
      visual_hits: [30, 40],
      all_hits: [10, 20, 30, 40],
      highlights: [{ start: 5, end: 25 }, { start: 25, end: 55 }],
      duration: 600,
      model: "ollama-7b",
    };

    useVideoStore.setState({ analysisRunning: true });
    useVideoStore.getState().setAnalysisDone(result);

    const state = useVideoStore.getState();
    expect(state.analysisRunning).toBe(false);
    expect(state.analysisProgress).toBeNull();
    expect(state.highlights).toEqual(result.highlights);
    expect(state.hitMarkers).toHaveLength(4);
    expect(state.hitMarkers.filter((m) => m.source === "visual")).toHaveLength(2);
    expect(state.hitMarkers.filter((m) => m.source === "audio")).toHaveLength(2);
  });

  it("cancelAnalysis resets analysis state", async () => {
    useVideoStore.setState({
      analysisJobId: "abc123",
      analysisRunning: true,
      analysisProgress: { phase: "visual", current: 5, total: 100, detail: "" },
    });

    await useVideoStore.getState().cancelAnalysis();

    const state = useVideoStore.getState();
    expect(state.analysisRunning).toBe(false);
    expect(state.analysisProgress).toBeNull();
    expect(state.analysisJobId).toBeNull();
  });

  it("cancelAnalysis is a no-op when no job is running", async () => {
    // Should not throw
    await useVideoStore.getState().cancelAnalysis();
    expect(useVideoStore.getState().analysisRunning).toBe(false);
  });

  it("updateHighlight replaces a single highlight", () => {
    useVideoStore.setState({
      highlights: [
        { start: 0, end: 10 },
        { start: 20, end: 30 },
      ],
    });

    useVideoStore.getState().updateHighlight(1, { start: 22, end: 35 });

    const highlights = useVideoStore.getState().highlights;
    expect(highlights[0]).toEqual({ start: 0, end: 10 });
    expect(highlights[1]).toEqual({ start: 22, end: 35 });
  });
});
