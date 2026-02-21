import { useRef } from "react";
import { Layout } from "./components/Layout";
import { VideoList } from "./components/VideoList";
import { UploadZone } from "./components/UploadZone";
import { VideoPlayer } from "./components/VideoPlayer";
import { Timeline } from "./components/Timeline";
import { AnalysisPanel } from "./components/AnalysisPanel";
import { ClipList } from "./components/ClipList";

function App() {
  const videoRef = useRef<HTMLVideoElement>(null);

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
