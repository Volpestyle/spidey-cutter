import { useVideoStore } from "../stores/videoStore";

export function VideoPlayer({
  videoRef,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
}) {
  const selectedVideo = useVideoStore((s) => s.selectedVideo);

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

  return (
    <video
      ref={videoRef}
      key={selectedVideo.id}
      src={`/api/videos/${selectedVideo.id}/stream.mp4`}
      controls
      style={{
        width: "100%",
        maxHeight: 500,
        background: "#000",
        borderRadius: 8,
      }}
    />
  );
}
