import { useRef } from "react";
import { Layout } from "./components/Layout";
import { VideoList } from "./components/VideoList";
import { UploadZone } from "./components/UploadZone";
import { VideoPlayer } from "./components/VideoPlayer";
import { Timeline } from "./components/Timeline";
import { AnalysisPanel } from "./components/AnalysisPanel";
import { ClipList } from "./components/ClipList";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useVideoStore } from "./stores/videoStore";

function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const highlights = useVideoStore((s) => s.highlights);
  const undo = useVideoStore((s) => s.undo);
  const redo = useVideoStore((s) => s.redo);
  const reelPlaying = useVideoStore((s) => s.reelPlaying);
  const setReelPlaying = useVideoStore((s) => s.setReelPlaying);

  useKeyboardShortcuts({
    videoRef,
    highlights,
    undo,
    redo,
    reelPlaying,
    setReelPlaying,
  });

  return (
    <Layout
      sidebar={
        <>
          <VideoList />
          <UploadZone />
        </>
      }
    >
      <VideoPlayer videoRef={videoRef} />
      <Timeline videoRef={videoRef} />
      <AnalysisPanel videoRef={videoRef} />
      <ClipList />
    </Layout>
  );
}

export default App;
