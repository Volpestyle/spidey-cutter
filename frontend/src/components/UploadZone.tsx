import { useCallback, useRef, useState } from "react";
import { useVideoStore } from "../stores/videoStore";
import { useToastStore } from "../stores/toastStore";
import { apiUpload } from "../api/client";

export function UploadZone() {
  const fetchVideos = useVideoStore((s) => s.fetchVideos);
  const { setUploadProgress } = useVideoStore();
  const addToast = useToastStore((s) => s.addToast);

  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [filename, setFilename] = useState("");
  const abortRef = useRef<(() => void) | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const doUpload = useCallback(
    (file: File) => {
      if (!file.name.toLowerCase().endsWith(".mkv")) {
        addToast("Only .mkv files are supported", "error");
        return;
      }

      setUploading(true);
      setProgress(0);
      setFilename(file.name);
      setUploadProgress(0, file.name);

      const { promise, abort } = apiUpload(
        "/videos/upload",
        file,
        (pct) => {
          setProgress(pct);
          setUploadProgress(pct, file.name);
        },
      );

      abortRef.current = abort;

      promise
        .then(() => {
          addToast(`Uploaded ${file.name}`, "success");
          fetchVideos();
        })
        .catch((err: Error) => {
          if (err.message !== "Upload cancelled") {
            addToast(`Upload failed: ${err.message}`, "error");
          }
        })
        .finally(() => {
          setUploading(false);
          setUploadProgress(null);
          abortRef.current = null;
        });
    },
    [fetchVideos, addToast, setUploadProgress],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) doUpload(file);
    },
    [doUpload],
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) doUpload(file);
      e.target.value = "";
    },
    [doUpload],
  );

  const handleCancel = useCallback(() => {
    abortRef.current?.();
    addToast("Upload cancelled", "info");
  }, [addToast]);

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
      {uploading ? (
        <div>
          <div
            style={{
              fontSize: 11,
              color: "#aaa",
              marginBottom: 6,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={filename}
          >
            {filename}
          </div>
          <div
            style={{
              height: 6,
              background: "#222",
              borderRadius: 3,
              overflow: "hidden",
              marginBottom: 6,
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${progress}%`,
                background: "#e44",
                borderRadius: 3,
                transition: "width 0.2s ease",
              }}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>
            <span style={{ color: "#888" }}>{Math.round(progress)}%</span>
            <button
              onClick={handleCancel}
              aria-label="Cancel upload"
              style={{
                background: "none",
                border: "none",
                color: "#e44",
                fontSize: 12,
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div>
          Drop .mkv file here or{" "}
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: "none",
              border: "none",
              color: "#48f",
              fontSize: 12,
              cursor: "pointer",
              textDecoration: "underline",
              padding: 0,
            }}
          >
            browse
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".mkv"
            onChange={handleFileSelect}
            style={{ display: "none" }}
          />
        </div>
      )}
    </div>
  );
}
