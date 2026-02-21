import { useEffect } from "react";
import { useVideoStore } from "../stores/videoStore";

function formatSize(bytes: number) {
  if (bytes > 1e9) return (bytes / 1e9).toFixed(1) + " GB";
  return (bytes / 1e6).toFixed(0) + " MB";
}

export function ClipList() {
  const { clips, fetchClips, selectedVideo } = useVideoStore();

  useEffect(() => {
    if (selectedVideo) fetchClips();
  }, [selectedVideo, fetchClips]);

  // Filter clips to current video
  const stem = selectedVideo?.filename.replace(/\.mkv$/i, "") || "";
  const matching = clips.filter((c) => c.filename.startsWith(stem));

  if (!selectedVideo || matching.length === 0) return null;

  return (
    <div style={{ marginTop: 16 }}>
      <h3 style={{ fontSize: 14, color: "#888", marginBottom: 8, fontWeight: 600 }}>
        Cut Clips ({matching.length})
      </h3>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
          gap: 10,
        }}
      >
        {matching.map((c) => (
          <div
            key={c.id}
            style={{
              background: "#151515",
              borderRadius: 6,
              padding: 10,
              border: "1px solid #222",
            }}
          >
            <div
              style={{
                fontSize: 12,
                color: "#ccc",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              title={c.filename}
            >
              {c.filename}
            </div>
            <div style={{ fontSize: 11, color: "#555", marginTop: 4 }}>
              {formatSize(c.size)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
