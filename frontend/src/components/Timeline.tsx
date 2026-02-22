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

function getTickInterval(duration: number): number {
  if (duration <= 120) return 30;
  if (duration <= 600) return 60;
  return 300;
}

export function Timeline({
  videoRef,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
}) {
  const { highlights, hitMarkers, videoInfo, updateHighlight, pushHighlightSnapshot } =
    useVideoStore();
  const trackRef = useRef<HTMLDivElement>(null);
  const [playhead, setPlayhead] = useState(0);
  const [dragging, setDragging] = useState<{
    idx: number;
    edge: "start" | "end";
  } | null>(null);
  const [hoverTime, setHoverTime] = useState<{
    time: number;
    x: number;
  } | null>(null);
  const [hoveredMarker, setHoveredMarker] = useState<number | null>(null);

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
      // Hover tooltip
      if (!dragging && trackRef.current) {
        const rect = trackRef.current.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        setHoverTime({ time: frac * duration, x: e.clientX - rect.left });
      }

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

  // Drag end — push undo snapshot
  const handlePointerUp = useCallback(() => {
    if (dragging) {
      pushHighlightSnapshot("Drag adjust");
    }
    setDragging(null);
  }, [dragging, pushHighlightSnapshot]);

  const handlePointerLeave = useCallback(() => {
    setHoverTime(null);
  }, []);

  if (!videoInfo) return null;

  // Generate time ticks
  const tickInterval = getTickInterval(duration);
  const ticks: number[] = [];
  for (let t = tickInterval; t < duration; t += tickInterval) {
    ticks.push(t);
  }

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
        onPointerLeave={handlePointerLeave}
        style={{
          position: "relative",
          height: 64,
          background: "#181818",
          borderRadius: 6,
          cursor: "pointer",
          overflow: "hidden",
          userSelect: "none",
        }}
      >
        {/* Time ticks */}
        {ticks.map((t) => {
          const left = (t / duration) * 100;
          return (
            <div key={`tick-${t}`}>
              <div
                style={{
                  position: "absolute",
                  left: `${left}%`,
                  top: 0,
                  bottom: 0,
                  width: 1,
                  background: "#252525",
                  pointerEvents: "none",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: `${left}%`,
                  top: 2,
                  fontSize: 9,
                  color: "#444",
                  transform: "translateX(-50%)",
                  pointerEvents: "none",
                }}
              >
                {formatTime(t)}
              </div>
            </div>
          );
        })}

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
                top: 14,
                bottom: 14,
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
                  left: -4,
                  top: 0,
                  bottom: 0,
                  width: 8,
                  cursor: "ew-resize",
                  background: color,
                  borderRadius: 3,
                  opacity: dragging?.idx === idx && dragging.edge === "start" ? 1 : 0.6,
                }}
              />
              {/* Drag handle: end edge */}
              <div
                onPointerDown={(e) => handleEdgeDown(e, idx, "end")}
                style={{
                  position: "absolute",
                  right: -4,
                  top: 0,
                  bottom: 0,
                  width: 8,
                  cursor: "ew-resize",
                  background: color,
                  borderRadius: 3,
                  opacity: dragging?.idx === idx && dragging.edge === "end" ? 1 : 0.6,
                }}
              />
            </div>
          );
        })}

        {/* Hit markers */}
        {hitMarkers.map((m, i) => {
          const left = (m.timestamp / duration) * 100;
          const color = m.source === "visual" ? "#48f" : "#4c6";
          const isHovered = hoveredMarker === i;
          return (
            <div
              key={`m${i}`}
              onMouseEnter={() => setHoveredMarker(i)}
              onMouseLeave={() => setHoveredMarker(null)}
              style={{
                position: "absolute",
                left: `${left}%`,
                bottom: 4,
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: color,
                transform: "translateX(-50%)",
                cursor: "default",
              }}
            >
              {isHovered && m.result && (
                <div className="timeline-tooltip" style={{ bottom: 12 }}>
                  {m.source} | {m.result.score}/10 | {m.result.type} |{" "}
                  {m.result.reason}
                </div>
              )}
              {isHovered && !m.result && (
                <div className="timeline-tooltip" style={{ bottom: 12 }}>
                  {m.source} hit @ {formatTime(m.timestamp)}
                </div>
              )}
            </div>
          );
        })}

        {/* Hover tooltip */}
        {hoverTime && !dragging && (
          <div
            className="timeline-tooltip"
            style={{ left: hoverTime.x, top: -24 }}
          >
            {formatTime(hoverTime.time)}
          </div>
        )}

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
