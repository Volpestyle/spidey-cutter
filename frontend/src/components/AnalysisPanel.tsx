import { useEffect, useState } from "react";
import { useAnalysis } from "../hooks/useAnalysis";
import { useHighlightReel } from "../hooks/useHighlightReel";
import { useVideoStore } from "../stores/videoStore";
import { apiFetch } from "../api/client";
import type { ModelInfo } from "../types";

export function AnalysisPanel({
  videoRef,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
}) {
  const { selectedVideo, highlights, saveHighlights, cutClips, cutting } =
    useVideoStore();
  const { run, cancel, analysisRunning, analysisProgress } = useAnalysis();
  const { play, stop, playing } = useHighlightReel(videoRef, highlights);

  const [models, setModels] = useState<Record<string, ModelInfo>>({});
  const [model, setModel] = useState("ollama-7b");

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
      {/* Controls row */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          disabled={analysisRunning}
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
            </option>
          ))}
        </select>

        <button
          onClick={() => run(model)}
          disabled={analysisRunning}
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

        {highlights.length > 0 && (
          <>
            <button
              onClick={playing ? stop : play}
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
              onClick={saveHighlights}
              style={{
                background: "#333",
                color: "#ddd",
                border: "1px solid #444",
                borderRadius: 4,
                padding: "6px 12px",
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Save
            </button>

            <button
              onClick={cutClips}
              disabled={cutting}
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

      {/* Progress bar */}
      {analysisRunning && (
        <div>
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
