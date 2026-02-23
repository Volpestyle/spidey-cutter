import { useSessionStore } from "../stores/sessionStore";
import { useToastStore } from "../stores/toastStore";

const STATUS_COLORS: Record<string, string> = {
  recording: "#e44",
  stopping: "#e90",
  postprocess: "#e90",
  idle: "#555",
  finalized: "#4c6",
  error: "#c33",
};

export function SessionPanel() {
  const selected = useSessionStore((s) => s.selected);
  const jobProgress = useSessionStore((s) => s.jobProgress);
  const generateProxy = useSessionStore((s) => s.generateProxy);
  const createArchive = useSessionStore((s) => s.createArchive);
  const setRawPath = useSessionStore((s) => s.setRawPath);
  const addToast = useToastStore((s) => s.addToast);

  if (!selected) return null;

  const statusColor = STATUS_COLORS[selected.status] ?? "#555";

  const handleGenerateProxy = async () => {
    try {
      await generateProxy(selected.id);
      addToast("Proxy generated", "success");
    } catch (err) {
      addToast(`Proxy failed: ${err instanceof Error ? err.message : "Unknown error"}`, "error");
    }
  };

  const handleCreateArchive = async () => {
    try {
      await createArchive(selected.id);
      addToast("Archive created", "success");
    } catch (err) {
      addToast(`Archive failed: ${err instanceof Error ? err.message : "Unknown error"}`, "error");
    }
  };

  const handleSetRawPath = async () => {
    const rawPath = prompt("Set raw file path for this session (absolute path):");
    if (!rawPath) return;
    try {
      await setRawPath(selected.id, rawPath);
      addToast("Raw path updated", "success");
    } catch (err) {
      addToast(`Failed: ${err instanceof Error ? err.message : "Unknown error"}`, "error");
    }
  };

  const progressPct = jobProgress?.percent ?? 0;

  return (
    <div
      style={{
        marginTop: 16,
        padding: 16,
        background: "#111",
        borderRadius: 8,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      {/* Session metadata */}
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13, color: "#aaa", fontFamily: "monospace" }}>
            {selected.id.slice(0, 16)}
          </span>
          <span
            style={{
              fontSize: 10,
              color: statusColor,
              border: `1px solid ${statusColor}`,
              borderRadius: 3,
              padding: "1px 6px",
              letterSpacing: 0.5,
              textTransform: "uppercase",
            }}
          >
            {selected.status}
          </span>
        </div>

        {(selected.gameTitle || selected.character) && (
          <div style={{ fontSize: 12, color: "#666" }}>
            {[selected.gameTitle, selected.character].filter(Boolean).join(" · ")}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 11, color: "#555", marginTop: 2 }}>
          <div><span style={{ color: "#444" }}>raw:</span> {selected.rawPath ?? "(unknown)"}</div>
          <div><span style={{ color: "#444" }}>proxy:</span> {selected.proxyPath ?? "(not generated)"}</div>
          <div><span style={{ color: "#444" }}>archive:</span> {selected.archivePath ?? "(not created)"}</div>
        </div>
      </div>

      {/* Action buttons */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          onClick={handleGenerateProxy}
          style={{
            background: "#48f",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            padding: "6px 14px",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Generate Proxy
        </button>

        <button
          onClick={handleCreateArchive}
          style={{
            background: "#e90",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            padding: "6px 14px",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Create Archive (HEVC)
        </button>

        <button
          onClick={handleSetRawPath}
          style={{
            background: "#333",
            color: "#ddd",
            border: "1px solid #444",
            borderRadius: 4,
            padding: "6px 14px",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          Set Raw Path
        </button>
      </div>

      {/* Job progress bar */}
      {jobProgress && (jobProgress.status === "running" || jobProgress.status === "queued") && (
        <div aria-live="polite">
          <div style={{ height: 6, background: "#222", borderRadius: 3, overflow: "hidden" }}>
            <div
              style={{
                height: "100%",
                width: `${progressPct}%`,
                background: "#48f",
                borderRadius: 3,
                transition: "width 0.3s ease",
              }}
            />
          </div>
          {jobProgress.message && (
            <div style={{ fontSize: 11, color: "#666", marginTop: 4 }}>{jobProgress.message}</div>
          )}
        </div>
      )}
    </div>
  );
}
