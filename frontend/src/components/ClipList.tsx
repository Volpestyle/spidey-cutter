import { useEffect, useState, useCallback } from "react";
import { useVideoStore } from "../stores/videoStore";
import { useToastStore } from "../stores/toastStore";

function formatSize(bytes: number) {
  if (bytes > 1e9) return (bytes / 1e9).toFixed(1) + " GB";
  return (bytes / 1e6).toFixed(0) + " MB";
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export function ClipList() {
  const { clips, fetchClips, selectedVideo, highlights } = useVideoStore();
  const addToast = useToastStore((s) => s.addToast);
  const [expandedClip, setExpandedClip] = useState<string | null>(null);

  useEffect(() => {
    if (selectedVideo) fetchClips();
  }, [selectedVideo, fetchClips]);

  // Filter clips to current video
  const stem = selectedVideo?.filename.replace(/\.mkv$/i, "") || "";
  const matching = clips.filter((c) => c.filename.startsWith(stem));

  const downloadAll = useCallback(async () => {
    for (const c of matching) {
      const a = document.createElement("a");
      a.href = `/api/clips/${c.id}/stream`;
      a.download = c.filename;
      a.click();
      // Small delay between downloads to avoid browser throttling
      await new Promise((r) => setTimeout(r, 500));
    }
    addToast(`Downloading ${matching.length} clips`, "info");
  }, [matching, addToast]);

  // Map clip index from filename (_hl_01 → index 0)
  function getClipDuration(filename: string): string | null {
    const match = filename.match(/_hl_(\d+)/);
    if (!match) return null;
    const idx = parseInt(match[1]) - 1;
    const hl = highlights[idx];
    if (!hl) return null;
    return formatTime(hl.end - hl.start);
  }

  if (!selectedVideo || matching.length === 0) return null;

  return (
    <div style={{ marginTop: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 8,
        }}
      >
        <h3 style={{ fontSize: 14, color: "#888", fontWeight: 600, margin: 0 }}>
          Cut Clips ({matching.length})
        </h3>
        {matching.length > 1 && (
          <button
            onClick={downloadAll}
            aria-label="Download all clips"
            style={{
              background: "#222",
              color: "#aaa",
              border: "1px solid #333",
              borderRadius: 4,
              padding: "4px 10px",
              fontSize: 11,
              cursor: "pointer",
            }}
          >
            Download All
          </button>
        )}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
          gap: 10,
        }}
      >
        {matching.map((c) => {
          const dur = getClipDuration(c.filename);
          const isExpanded = expandedClip === c.id;
          return (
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
              <div
                style={{
                  fontSize: 11,
                  color: "#555",
                  marginTop: 4,
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <span>{formatSize(c.size)}</span>
                {dur && <span>{dur}</span>}
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 6,
                  marginTop: 6,
                }}
              >
                <button
                  onClick={() =>
                    setExpandedClip(isExpanded ? null : c.id)
                  }
                  aria-label={isExpanded ? "Hide preview" : "Play clip"}
                  style={{
                    background: isExpanded ? "#333" : "#222",
                    color: "#aaa",
                    border: "1px solid #333",
                    borderRadius: 4,
                    padding: "3px 8px",
                    fontSize: 11,
                    cursor: "pointer",
                  }}
                >
                  {isExpanded ? "Hide" : "Play"}
                </button>
                <a
                  href={`/api/clips/${c.id}/stream`}
                  download={c.filename}
                  aria-label={`Download ${c.filename}`}
                  style={{
                    background: "#222",
                    color: "#aaa",
                    border: "1px solid #333",
                    borderRadius: 4,
                    padding: "3px 8px",
                    fontSize: 11,
                    textDecoration: "none",
                    display: "inline-block",
                  }}
                >
                  Download
                </a>
              </div>
              {isExpanded && (
                <video
                  src={`/api/clips/${c.id}/stream`}
                  controls
                  autoPlay
                  style={{
                    width: "100%",
                    borderRadius: 4,
                    marginTop: 8,
                    background: "#000",
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
