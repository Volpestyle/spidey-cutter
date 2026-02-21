import { useCallback, useState } from "react";
import { useVideoStore } from "../stores/videoStore";

export function UploadZone() {
  const fetchVideos = useVideoStore((s) => s.fetchVideos);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);

      const file = e.dataTransfer.files[0];
      if (!file || !file.name.toLowerCase().endsWith(".mkv")) return;

      setUploading(true);
      const form = new FormData();
      form.append("file", file);

      try {
        const res = await fetch("/api/videos/upload", {
          method: "POST",
          body: form,
        });
        if (!res.ok) {
          const text = await res.text();
          alert(`Upload failed: ${text}`);
        } else {
          fetchVideos();
        }
      } finally {
        setUploading(false);
      }
    },
    [fetchVideos],
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      style={{
        padding: "16px",
        borderTop: "1px solid #222",
        textAlign: "center",
        fontSize: 12,
        color: dragging ? "#e44" : "#555",
        background: dragging ? "#1a0a0a" : "transparent",
        transition: "all 0.2s",
        cursor: "default",
      }}
    >
      {uploading ? "Uploading..." : "Drop .mkv file here to upload"}
    </div>
  );
}
