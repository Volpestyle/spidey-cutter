import { useEffect } from "react";
import { useVideoStore } from "../stores/videoStore";

function formatSize(bytes: number) {
  return (bytes / 1e9).toFixed(1) + " GB";
}

function SkeletonItem() {
  return (
    <div style={{ display: "flex", gap: 10, padding: "10px 16px" }}>
      <div
        className="skeleton"
        style={{ width: 80, height: 45, borderRadius: 4, flexShrink: 0 }}
      />
      <div style={{ flex: 1 }}>
        <div
          className="skeleton"
          style={{ height: 14, width: "80%", marginBottom: 6 }}
        />
        <div className="skeleton" style={{ height: 12, width: "40%" }} />
      </div>
    </div>
  );
}

export function VideoList() {
  const { videos, loadingVideos, fetchVideos, selectedVideo, selectVideo } =
    useVideoStore();

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  if (loadingVideos) {
    return (
      <div style={{ flex: 1, overflowY: "auto" }}>
        <SkeletonItem />
        <SkeletonItem />
        <SkeletonItem />
        <SkeletonItem />
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: "auto" }}>
      {videos.map((v) => {
        const active = selectedVideo?.id === v.id;
        return (
          <div
            key={v.id}
            role="button"
            tabIndex={0}
            aria-label={`Select video ${v.filename}`}
            onClick={() => selectVideo(v)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                selectVideo(v);
              }
            }}
            style={{
              display: "flex",
              gap: 10,
              padding: "10px 16px",
              cursor: "pointer",
              background: active ? "#1a1a2e" : "transparent",
              borderLeft: active ? "3px solid #e44" : "3px solid transparent",
              transition: "background 0.15s",
            }}
            onMouseEnter={(e) => {
              if (!active)
                (e.currentTarget as HTMLElement).style.background = "#111";
            }}
            onMouseLeave={(e) => {
              if (!active)
                (e.currentTarget as HTMLElement).style.background =
                  "transparent";
            }}
          >
            <img
              src={`/api/videos/${v.id}/thumbnail`}
              alt=""
              style={{
                width: 80,
                height: 45,
                objectFit: "cover",
                borderRadius: 4,
                background: "#222",
              }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13,
                  color: "#ddd",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
                title={v.filename}
              >
                {v.filename}
              </div>
              <div style={{ fontSize: 11, color: "#666", marginTop: 2 }}>
                {formatSize(v.size)}
              </div>
            </div>
          </div>
        );
      })}
      {videos.length === 0 && (
        <div style={{ padding: 16, color: "#666", fontSize: 13 }}>
          No videos found in CLIPS_DIR
        </div>
      )}
    </div>
  );
}
