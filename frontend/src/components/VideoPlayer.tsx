import { useState, useEffect } from "react";
import { useVideoStore } from "../stores/videoStore";

export function VideoPlayer({
  videoRef,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
}) {
  const selectedVideo = useVideoStore((s) => s.selectedVideo);
  const videoInfo = useVideoStore((s) => s.videoInfo);
  const [buffering, setBuffering] = useState(false);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    const onWaiting = () => setBuffering(true);
    const onPlaying = () => setBuffering(false);
    const onCanPlay = () => setBuffering(false);

    vid.addEventListener("waiting", onWaiting);
    vid.addEventListener("playing", onPlaying);
    vid.addEventListener("canplay", onCanPlay);

    return () => {
      vid.removeEventListener("waiting", onWaiting);
      vid.removeEventListener("playing", onPlaying);
      vid.removeEventListener("canplay", onCanPlay);
    };
  }, [videoRef, selectedVideo]);

  if (!selectedVideo) {
    return (
      <div
        style={{
          height: 400,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#111",
          borderRadius: 8,
          color: "#444",
          fontSize: 16,
        }}
      >
        Select a video to begin
      </div>
    );
  }

  const showSpinner = (selectedVideo && !videoInfo) || buffering;

  return (
    <div style={{ position: "relative" }}>
      <video
        ref={videoRef}
        key={selectedVideo.id}
        src={`/api/videos/${selectedVideo.id}/stream.mp4`}
        controls
        aria-label={`Video player: ${selectedVideo.filename}`}
        style={{
          width: "100%",
          maxHeight: 500,
          background: "#000",
          borderRadius: 8,
          display: "block",
        }}
      />
      {showSpinner && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(0,0,0,0.4)",
            borderRadius: 8,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              border: "3px solid #333",
              borderTopColor: "#e44",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
            }}
          />
        </div>
      )}
    </div>
  );
}
