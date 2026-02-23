import { useState } from "react";
import { useSessionStore } from "../stores/sessionStore";
import { useToastStore } from "../stores/toastStore";

const API = "http://127.0.0.1:27123";

export function ExportPanel() {
  const selected = useSessionStore((s) => s.selected);
  const highlights = useSessionStore((s) => s.highlights);
  const selectedHighlightIds = useSessionStore((s) => s.selectedHighlightIds);
  const selectAllHighlights = useSessionStore((s) => s.selectAllHighlights);
  const clearHighlightSelection = useSessionStore((s) => s.clearHighlightSelection);
  const toggleHighlightSelected = useSessionStore((s) => s.toggleHighlightSelected);
  const addToast = useToastStore((s) => s.addToast);

  const [exporting, setExporting] = useState(false);
  const [format, setFormat] = useState<"mp4" | "mkv">("mp4");
  const [mode, setMode] = useState<"accurate" | "fast">("accurate");
  const [preSec, setPreSec] = useState(2);
  const [postSec, setPostSec] = useState(1);

  if (!selected || highlights.length === 0) return null;

  const selectedItems = highlights
    .filter((h) => selectedHighlightIds.has(h.id))
    .map((h) => ({
      id: h.id,
      startSec: h.startSec,
      endSec: h.endSec,
      label: (h.tags ?? []).join("_") || "highlight",
    }));

  const handleExport = async () => {
    if (selectedItems.length === 0) return;
    setExporting(true);
    try {
      const res = await fetch(`${API}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: selected.id,
          items: selectedItems,
          format,
          mode,
          padding: { preSec, postSec },
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`${res.status}: ${text}`);
      }
      addToast(`Export started for ${selectedItems.length} clip${selectedItems.length !== 1 ? "s" : ""}`, "success");
    } catch (err) {
      addToast(`Export failed: ${err instanceof Error ? err.message : "Unknown error"}`, "error");
    } finally {
      setExporting(false);
    }
  };

  const btnStyle = (active: boolean) => ({
    background: active ? "#333" : "#1a1a1a",
    color: active ? "#ddd" : "#666",
    border: `1px solid ${active ? "#555" : "#333"}`,
    borderRadius: 4,
    padding: "4px 10px",
    fontSize: 12,
    cursor: "pointer",
  });

  function formatTime(s: number) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
    return `${m}:${String(sec).padStart(2, "0")}`;
  }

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
      {/* Header row */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <h3 style={{ fontSize: 13, color: "#888", fontWeight: 600, margin: 0 }}>
          Highlight Candidates ({highlights.length})
        </h3>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button onClick={selectAllHighlights} style={btnStyle(false)}>Select All</button>
          <button onClick={clearHighlightSelection} style={btnStyle(false)}>Clear</button>
        </div>
      </div>

      {/* Highlight list */}
      <div style={{ display: "grid", gap: 6 }}>
        {highlights.map((h, idx) => {
          const checked = selectedHighlightIds.has(h.id);
          return (
            <div
              key={h.id}
              style={{
                background: "#151515",
                borderRadius: 6,
                padding: 10,
                border: `1px solid ${checked ? "#333" : "#222"}`,
                display: "grid",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleHighlightSelected(h.id)}
                  aria-label={`Select highlight ${idx + 1}`}
                />
                <b style={{ fontSize: 13, color: "#ccc" }}>
                  {(h.tags ?? []).join(", ") || `highlight ${idx + 1}`}
                </b>
                <span style={{ marginLeft: "auto", fontSize: 11, color: "#555" }}>
                  score: {h.score}
                </span>
              </div>
              <div style={{ fontSize: 11, color: "#666" }}>
                <b style={{ color: "#aaa" }}>{formatTime(h.startSec)}</b>
                {" → "}
                <b style={{ color: "#aaa" }}>{formatTime(h.endSec)}</b>
                <span style={{ color: "#444" }}> ({(h.endSec - h.startSec).toFixed(1)}s)</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Export options */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: 12, color: "#666" }}>Format:</span>
          <button onClick={() => setFormat("mp4")} style={btnStyle(format === "mp4")}>mp4</button>
          <button onClick={() => setFormat("mkv")} style={btnStyle(format === "mkv")}>mkv</button>
          <span style={{ fontSize: 12, color: "#666", marginLeft: 8 }}>Mode:</span>
          <button onClick={() => setMode("accurate")} style={btnStyle(mode === "accurate")}>accurate</button>
          <button onClick={() => setMode("fast")} style={btnStyle(mode === "fast")}>fast</button>
        </div>

        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#aaa" }}>
            <span style={{ width: 64 }}>Pre ({preSec}s)</span>
            <input type="range" min={0} max={10} step={1} value={preSec} onChange={(e) => setPreSec(Number(e.target.value))} style={{ width: 100 }} />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#aaa" }}>
            <span style={{ width: 64 }}>Post ({postSec}s)</span>
            <input type="range" min={0} max={10} step={1} value={postSec} onChange={(e) => setPostSec(Number(e.target.value))} style={{ width: 100 }} />
          </label>
        </div>
      </div>

      {/* Export button */}
      <button
        onClick={handleExport}
        disabled={selectedItems.length === 0 || exporting}
        aria-label="Export selected highlights"
        style={{
          background: exporting || selectedItems.length === 0 ? "#333" : "#4c6",
          color: "#fff",
          border: "none",
          borderRadius: 4,
          padding: "8px 20px",
          fontSize: 13,
          fontWeight: 600,
          cursor: selectedItems.length === 0 || exporting ? "default" : "pointer",
          alignSelf: "flex-start",
        }}
      >
        {exporting ? "Exporting..." : `Export ${selectedItems.length} clip${selectedItems.length !== 1 ? "s" : ""}`}
      </button>
    </div>
  );
}
