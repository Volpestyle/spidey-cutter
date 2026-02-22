import { useCallback, useState } from "react";
import { useVideoStore } from "../stores/videoStore";
import { useSSE } from "./useSSE";
import type { AnalysisResult, FrameResult, ProgressEvent } from "../types";

export function useAnalysis() {
  const {
    startAnalysis,
    cancelAnalysis,
    setProgress,
    setAnalysisDone,
    setAnalysisRunning,
    setAnalysisError,
    addFrameResult,
    analysisJobId,
    analysisRunning,
    analysisProgress,
    analysisError,
  } = useVideoStore();

  const [ssePath, setSsePath] = useState<string | null>(null);

  useSSE(
    ssePath,
    {
      progress: (data) => {
        const p = data as ProgressEvent;
        setProgress(p);
        // Capture frame results for hit marker tooltips
        if (
          p.phase === "visual" &&
          typeof p.detail === "object" &&
          p.detail !== null &&
          "result" in p.detail &&
          "timestamp" in p.detail
        ) {
          addFrameResult(
            p.detail.timestamp as number,
            p.detail.result as FrameResult,
          );
        }
      },
      done: (data) => {
        setAnalysisDone(data as AnalysisResult);
        setSsePath(null);
      },
      error: (data) => {
        const msg =
          (data as Record<string, string>)?.message || "Analysis failed";
        setAnalysisError(msg);
        setAnalysisRunning(false);
        setSsePath(null);
      },
      cancelled: () => {
        setAnalysisRunning(false);
        setSsePath(null);
      },
    },
    // onConnectionError
    () => {
      setAnalysisError("Connection to server lost");
      setAnalysisRunning(false);
      setSsePath(null);
    },
  );

  const run = useCallback(
    async (model: string) => {
      const jobId = await startAnalysis(model);
      setSsePath(`/analysis/${jobId}/progress`);
    },
    [startAnalysis],
  );

  const cancel = useCallback(async () => {
    await cancelAnalysis();
    setSsePath(null);
  }, [cancelAnalysis]);

  return {
    run,
    cancel,
    analysisRunning,
    analysisProgress,
    analysisJobId,
    analysisError,
  };
}
