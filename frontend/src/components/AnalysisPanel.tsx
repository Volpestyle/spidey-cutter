import { useEffect, useState } from "react";
import { useAnalysis } from "../hooks/useAnalysis";
import { useHighlightReel } from "../hooks/useHighlightReel";
import { useVideoStore } from "../stores/videoStore";
import { useToastStore } from "../stores/toastStore";
import { apiFetch } from "../api/client";
import type { AnalysisParams, ModelInfo } from "../types";

const PARAM_DEFS: {
  key: keyof AnalysisParams;
  label: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: "padding_secs", label: "Padding (seconds)", min: 0, max: 60, step: 1 },
  { key: "frame_interval", label: "Frame interval (s)", min: 1, max: 10, step: 1 },
  { key: "merge_gap", label: "Merge gap (seconds)", min: 5, max: 120, step: 5 },
  { key: "highlight_thresh", label: "Highlight threshold", min: 1, max: 10, step: 1 },
  { key: "audio_multiplier", label: "Audio multiplier", min: 1, max: 5, step: 0.1 },
];

export function AnalysisPanel({
  videoRef,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
}) {
  const {
    selectedVideo,
    highlights,
    saveHighlights,
    cutClips,
    cutting,
    undo,
    redo,
    resetHighlightsToAnalysis,
    highlightHistory,
    historyIndex,
    originalHighlights,
    analysisParams,
    setAnalysisParams,
    setReelPlaying,
    setAnalysisError,
  } = useVideoStore();
  const { run, cancel, analysisRunning, analysisProgress, analysisError } =
    useAnalysis();
  const { play, stop, playing } = useHighlightReel(videoRef, highlights);
  const addToast = useToastStore((s) => s.addToast);

  const [models, setModels] = useState<Record<string, ModelInfo>>({});
  const [model, setModel] = useState("ollama-7b");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saved">("idle");

  // Sync reel playing state to store
  useEffect(() => {
    setReelPlaying(playing);
  }, [playing, setReelPlaying]);

  useEffect(() => {
    apiFetch<Record<string, ModelInfo>>("/models").then(setModels);
  }, []);

  if (!selectedVideo) return null;

  const progress = analysisProgress;
  let progressPct = 0;
  let progressLabel = "";
  if (progress) {
    if (progress.total > 0) {
      progressPct = (progress.current / progress.total) * 100;
    }
    progressLabel = `${progress.phase}: ${progress.current}/${progress.total}`;
  }

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < highlightHistory.length - 1;

  const selectedModelInfo = models[model];

  const handleSave = async () => {
    try {
      await saveHighlights();
      setSaveState("saved");
      addToast("Highlights saved", "success");
      setTimeout(() => setSaveState("idle"), 1500);
    } catch (err) {
      addToast(
        `Save failed: ${err instanceof Error ? err.message : "Unknown error"}`,
        "error",
      );
    }
  };

  const handleCut = async () => {
    try {
      await cutClips();
      addToast("Clips cut successfully", "success");
    } catch (err) {
      addToast(
        `Cut failed: ${err instanceof Error ? err.message : "Unknown error"}`,
        "error",
      );
    }
  };

  return (
    <div
      style={{
        marginTop: 16,
        padding: 16,
        background: "#111",
        borderRadius: 8,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      {/* Error banner */}
      {analysisError && (
        <div
          style={{
            padding: "10px 14px",
            background: "#1a0a0a",
            border: "1px solid #e44",
            borderRadius: 6,
            fontSize: 13,
            color: "#e88",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <span style={{ flex: 1 }}>{analysisError}</span>
          <button
            onClick={() => run(model)}
            aria-label="Retry analysis"
            style={{
              background: "#e44",
              color: "#fff",
              border: "none",
              borderRadius: 4,
              padding: "4px 12px",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Retry
          </button>
          <button
            onClick={() => setAnalysisError(null)}
            aria-label="Dismiss error"
            style={{
              background: "none",
              border: "none",
              color: "#666",
              fontSize: 16,
              cursor: "pointer",
              padding: 2,
            }}
          >
            &times;
          </button>
        </div>
      )}

      {/* Controls row */}
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          disabled={analysisRunning}
          aria-label="Select analysis model"
          style={{
            background: "#222",
            color: "#ddd",
            border: "1px solid #333",
            borderRadius: 4,
            padding: "6px 10px",
            fontSize: 13,
          }}
        >
          {Object.entries(models).map(([key, m]) => (
            <option key={key} value={key}>
              {m.label}
              {m.recommended ? " (Recommended)" : ""}
            </option>
          ))}
        </select>

        <button
          onClick={() => run(model)}
          disabled={analysisRunning}
          aria-label="Start analysis"
          style={{
            background: analysisRunning ? "#333" : "#e44",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            padding: "6px 16px",
            fontSize: 13,
            fontWeight: 600,
            cursor: analysisRunning ? "default" : "pointer",
          }}
        >
          {analysisRunning ? "Analyzing..." : "Analyze"}
        </button>

        {analysisRunning && (
          <button
            onClick={cancel}
            aria-label="Cancel analysis"
            style={{
              background: "#a33",
              color: "#fff",
              border: "none",
              borderRadius: 4,
              padding: "6px 16px",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
        )}

        {/* Settings gear */}
        <button
          onClick={() => setSettingsOpen(!settingsOpen)}
          aria-label="Analysis settings"
          title="Analysis settings"
          style={{
            background: settingsOpen ? "#333" : "#222",
            color: "#888",
            border: "1px solid #333",
            borderRadius: 4,
            padding: "6px 10px",
            fontSize: 14,
            cursor: "pointer",
          }}
        >
          &#9881;
        </button>

        {highlights.length > 0 && (
          <>
            {/* Undo / Redo */}
            <button
              onClick={undo}
              disabled={!canUndo}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              style={{
                background: "#222",
                color: canUndo ? "#ddd" : "#444",
                border: "1px solid #333",
                borderRadius: 4,
                padding: "6px 10px",
                fontSize: 13,
                cursor: canUndo ? "pointer" : "default",
              }}
            >
              &#8617;
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              aria-label="Redo"
              title="Redo (Ctrl+Shift+Z)"
              style={{
                background: "#222",
                color: canRedo ? "#ddd" : "#444",
                border: "1px solid #333",
                borderRadius: 4,
                padding: "6px 10px",
                fontSize: 13,
                cursor: canRedo ? "pointer" : "default",
              }}
            >
              &#8618;
            </button>

            {originalHighlights.length > 0 && (
              <button
                onClick={resetHighlightsToAnalysis}
                aria-label="Reset to analysis"
                title="Reset highlights to analysis result"
                style={{
                  background: "#222",
                  color: "#888",
                  border: "1px solid #333",
                  borderRadius: 4,
                  padding: "6px 10px",
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Reset
              </button>
            )}

            <button
              onClick={playing ? stop : play}
              aria-label={playing ? "Stop reel" : "Play reel"}
              style={{
                background: playing ? "#e90" : "#2a6",
                color: "#fff",
                border: "none",
                borderRadius: 4,
                padding: "6px 16px",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {playing ? "Stop Reel" : "Play Reel"}
            </button>

            <button
              onClick={handleSave}
              aria-label="Save highlights"
              style={{
                background: saveState === "saved" ? "#2a6" : "#333",
                color: saveState === "saved" ? "#fff" : "#ddd",
                border: "1px solid #444",
                borderRadius: 4,
                padding: "6px 12px",
                fontSize: 13,
                cursor: "pointer",
                transition: "background 0.2s",
              }}
            >
              {saveState === "saved" ? "Saved \u2713" : "Save"}
            </button>

            <button
              onClick={handleCut}
              disabled={cutting}
              aria-label="Cut clips"
              style={{
                background: cutting ? "#333" : "#48f",
                color: "#fff",
                border: "none",
                borderRadius: 4,
                padding: "6px 16px",
                fontSize: 13,
                fontWeight: 600,
                cursor: cutting ? "default" : "pointer",
              }}
            >
              {cutting ? "Cutting..." : "Cut Clips"}
            </button>
          </>
        )}
      </div>

      {/* Model description */}
      {selectedModelInfo && (selectedModelInfo.description || selectedModelInfo.speed) && (
        <div style={{ fontSize: 11, color: "#666", display: "flex", gap: 8 }}>
          {selectedModelInfo.description && (
            <span>{selectedModelInfo.description}</span>
          )}
          {selectedModelInfo.speed && (
            <span style={{ color: "#555" }}>| {selectedModelInfo.speed}</span>
          )}
          {selectedModelInfo.cost && (
            <span style={{ color: "#555" }}>| {selectedModelInfo.cost}</span>
          )}
          {selectedModelInfo.recommended && (
            <span style={{ color: "#4c6", fontWeight: 600 }}>(Recommended)</span>
          )}
        </div>
      )}

      {/* Settings panel */}
      {settingsOpen && (
        <div
          style={{
            padding: 12,
            background: "#1a1a1a",
            borderRadius: 6,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ fontSize: 12, color: "#888", fontWeight: 600 }}>
            Analysis Parameters
          </div>
          {PARAM_DEFS.map((p) => (
            <label
              key={p.key}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                fontSize: 12,
                color: "#aaa",
              }}
            >
              <span style={{ width: 140, flexShrink: 0 }}>{p.label}</span>
              <input
                type="range"
                min={p.min}
                max={p.max}
                step={p.step}
                value={analysisParams[p.key]}
                onChange={(e) =>
                  setAnalysisParams({ [p.key]: parseFloat(e.target.value) })
                }
                style={{ flex: 1 }}
              />
              <span style={{ width: 36, textAlign: "right", color: "#ddd" }}>
                {analysisParams[p.key]}
              </span>
            </label>
          ))}
        </div>
      )}

      {/* Progress bar */}
      {analysisRunning && (
        <div aria-live="polite">
          <div
            style={{
              height: 6,
              background: "#222",
              borderRadius: 3,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${progressPct}%`,
                background: "#e44",
                borderRadius: 3,
                transition: "width 0.3s ease",
              }}
            />
          </div>
          <div style={{ fontSize: 11, color: "#666", marginTop: 4 }}>
            {progressLabel}
          </div>
        </div>
      )}
    </div>
  );
}
