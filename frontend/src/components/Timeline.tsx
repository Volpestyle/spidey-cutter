import { useEffect, useRef, useState, useCallback } from "react";
import { useVideoStore } from "../stores/videoStore";
import type { Highlight } from "../types";

function regionColor(_hl: Highlight, _idx: number) {
  const palette = ["#e44", "#e90", "#ec0", "#4ae"];
  return palette[_idx % palette.length];
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export function Timeline({
  videoRef,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
}) {
  const { highlights, hitMarkers, videoInfo, updateHighlight } = useVideoStore();
  const trackRef = useRef<HTMLDivElement>(null);
  const [playhead, setPlayhead] = useState(0);
  const [dragging, setDragging] = useState<{
    idx: number;
    edge: "start" | "end";
  } | null>(null);

  const duration = videoInfo?.duration || 1;

  // Sync playhead to video time
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const onUpdate = () => setPlayhead(vid.currentTime);
    vid.addEventListener("timeupdate", onUpdate);
    return () => vid.removeEventListener("timeupdate", onUpdate);
  }, [videoRef]);

  // Click-to-seek
  const handleTrackClick = useCallback(
    (e: React.MouseEvent) => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || !videoRef.current) return;
      const frac = (e.clientX - rect.left) / rect.width;
      videoRef.current.currentTime = frac * duration;
    },
    [duration, videoRef],
  );

  // Drag start
  const handleEdgeDown = useCallback(
    (e: React.PointerEvent, idx: number, edge: "start" | "end") => {
      e.stopPropagation();
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      setDragging({ idx, edge });
    },
    [],
  );

  // Drag move
  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging || !trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const time = frac * duration;
      const hl = { ...highlights[dragging.idx] };
      if (dragging.edge === "start") {
        hl.start = Math.min(time, hl.end - 1);
      } else {
        hl.end = Math.max(time, hl.start + 1);
      }
      updateHighlight(dragging.idx, hl);
    },
    [dragging, duration, highlights, updateHighlight],
  );

  // Drag end
  const handlePointerUp = useCallback(() => {
    setDragging(null);
  }, []);

  if (!videoInfo) return null;

  return (
    <div style={{ marginTop: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 11,
          color: "#666",
          marginBottom: 4,
        }}
      >
        <span>{formatTime(playhead)}</span>
        <span>{formatTime(duration)}</span>
      </div>

      <div
        ref={trackRef}
        onClick={handleTrackClick}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          position: "relative",
          height: 48,
          background: "#181818",
          borderRadius: 6,
          cursor: "pointer",
          overflow: "hidden",
          userSelect: "none",
        }}
      >
        {/* Highlight regions */}
        {highlights.map((hl, idx) => {
          const left = (hl.start / duration) * 100;
          const width = ((hl.end - hl.start) / duration) * 100;
          const color = regionColor(hl, idx);
          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                left: `${left}%`,
                width: `${width}%`,
                top: 4,
                bottom: 4,
                background: color + "33",
                border: `1px solid ${color}`,
                borderRadius: 3,
              }}
              title={`${formatTime(hl.start)} - ${formatTime(hl.end)}`}
            >
              {/* Drag handle: start edge */}
              <div
                onPointerDown={(e) => handleEdgeDown(e, idx, "start")}
                style={{
                  position: "absolute",
                  left: -3,
                  top: 0,
                  bottom: 0,
                  width: 6,
                  cursor: "ew-resize",
                  background: dragging?.idx === idx && dragging.edge === "start" ? color : "transparent",
                  borderRadius: 3,
                }}
              />
              {/* Drag handle: end edge */}
              <div
                onPointerDown={(e) => handleEdgeDown(e, idx, "end")}
                style={{
                  position: "absolute",
                  right: -3,
                  top: 0,
                  bottom: 0,
                  width: 6,
                  cursor: "ew-resize",
                  background: dragging?.idx === idx && dragging.edge === "end" ? color : "transparent",
                  borderRadius: 3,
                }}
              />
            </div>
          );
        })}

        {/* Hit markers */}
        {hitMarkers.map((m, i) => {
          const left = (m.timestamp / duration) * 100;
          const color = m.source === "visual" ? "#48f" : "#4c6";
          return (
            <div
              key={`m${i}`}
              style={{
                position: "absolute",
                left: `${left}%`,
                bottom: 2,
                width: 4,
                height: 4,
                borderRadius: "50%",
                background: color,
                transform: "translateX(-50%)",
                pointerEvents: "none",
              }}
            />
          );
        })}

        {/* Playhead */}
        <div
          style={{
            position: "absolute",
            left: `${(playhead / duration) * 100}%`,
            top: 0,
            bottom: 0,
            width: 2,
            background: "#fff",
            pointerEvents: "none",
            transition: dragging ? "none" : "left 0.1s linear",
          }}
        />
      </div>

      <div
        style={{
          fontSize: 11,
          color: "#555",
          marginTop: 4,
        }}
      >
        {highlights.length} region{highlights.length !== 1 ? "s" : ""} &middot;
        Drag edges to adjust &middot;{" "}
        <span style={{ color: "#48f" }}>&#9679;</span> visual{" "}
        <span style={{ color: "#4c6" }}>&#9679;</span> audio
      </div>
    </div>
  );
}
