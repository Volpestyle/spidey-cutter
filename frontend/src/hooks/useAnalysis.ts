import { useCallback, useState } from "react";
import { useVideoStore } from "../stores/videoStore";
import { useSSE } from "./useSSE";
import type { AnalysisResult, ProgressEvent } from "../types";

export function useAnalysis() {
  const {
    startAnalysis,
    cancelAnalysis,
    setProgress,
    setAnalysisDone,
    setAnalysisRunning,
    analysisJobId,
    analysisRunning,
    analysisProgress,
  } = useVideoStore();

  const [ssePath, setSsePath] = useState<string | null>(null);

  useSSE(ssePath, {
    progress: (data) => {
      setProgress(data as ProgressEvent);
    },
    done: (data) => {
      setAnalysisDone(data as AnalysisResult);
      setSsePath(null);
    },
    error: () => {
      setAnalysisRunning(false);
      setSsePath(null);
    },
    cancelled: () => {
      setAnalysisRunning(false);
      setSsePath(null);
    },
  });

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

  return { run, cancel, analysisRunning, analysisProgress, analysisJobId };
}
