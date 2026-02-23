import { useCallback, useEffect, useRef, useState } from "react";
import type { IngestedEvent } from "@ghs/shared";
import { useSessionStore } from "./stores/sessionStore";

function formatTime(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

function getTickInterval(duration: number): number {
  if (duration <= 120) return 30;
  if (duration <= 600) return 60;
  return 300;
}

function eventColor(name: string): string {
  if (/\bkill\b/i.test(name)) return "#e44";
  if (/\bdeath\b/i.test(name)) return "#888";
  if (/\bassist\b/i.test(name)) return "#e90";
  return "#48f";
}

const REGION_PALETTE = ["#e44", "#e90", "#ec0", "#4ae"];

export function Timeline({
  videoRef,
}: {
  videoRef: React.RefObject<HTMLVideoElement>;
}) {
  const highlights = useSessionStore((s) => s.highlights);
  const events = useSessionStore((s) => s.events);
  const selected = useSessionStore((s) => s.selected);
  const selectedHighlightIds = useSessionStore((s) => s.selectedHighlightIds);
  const toggleHighlightSelected = useSessionStore((s) => s.toggleHighlightSelected);

  const trackRef = useRef<HTMLDivElement>(null);
  const [playhead, setPlayhead] = useState(0);
  const [hoverTime, setHoverTime] = useState<{ time: number; x: number } | null>(null);
  const [hoveredEventIdx, setHoveredEventIdx] = useState<number | null>(null);
  const [dragging, setDragging] = useState<{ id: string; edge: "start" | "end" } | null>(null);
  const [adjustments, setAdjustments] = useState<Record<string, { startSec: number; endSec: number }>>({});

  const duration = (selected?.rawDurationSec as number | undefined) ?? 0;
  const proxyUrl = selected?.proxyPath
    ? `http://127.0.0.1:27123/sessions/${selected.id}/proxy.mp4`
    : null;

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const onUpdate = () => setPlayhead(vid.currentTime);
    vid.addEventListener("timeupdate", onUpdate);
    return () => vid.removeEventListener("timeupdate", onUpdate);
  }, [videoRef]);

  useEffect(() => {
    setAdjustments({});
  }, [highlights]);

  const handleTrackClick = useCallback(
    (e: React.MouseEvent) => {
      if (dragging) return;
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || !videoRef.current || duration === 0) return;
      const frac = (e.clientX - rect.left) / rect.width;
      videoRef.current.currentTime = frac * duration;
    },
    [dragging, duration, videoRef],
  );

  const handleEdgeDown = useCallback(
    (e: React.PointerEvent, id: string, edge: "start" | "end") => {
      e.stopPropagation();
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      const hl = highlights.find((h) => h.id === id);
      if (!hl) return;
      setAdjustments((prev) => ({
        ...prev,
        [id]: prev[id] ?? { startSec: hl.startSec, endSec: hl.endSec },
      }));
      setDragging({ id, edge });
    },
    [highlights],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!trackRef.current || duration === 0) return;
      const rect = trackRef.current.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const time = frac * duration;

      if (!dragging) {
        setHoverTime({ time, x: e.clientX - rect.left });
        return;
      }

      setAdjustments((prev) => {
        const hl = highlights.find((h) => h.id === dragging.id);
        const cur = prev[dragging.id] ?? (hl ? { startSec: hl.startSec, endSec: hl.endSec } : { startSec: 0, endSec: 1 });
        if (dragging.edge === "start") {
          return { ...prev, [dragging.id]: { ...cur, startSec: Math.min(time, cur.endSec - 1) } };
        }
        return { ...prev, [dragging.id]: { ...cur, endSec: Math.max(time, cur.startSec + 1) } };
      });
    },
    [dragging, duration, highlights],
  );

  if (!selected || duration === 0) return null;

  const tickInterval = getTickInterval(duration);
  const ticks: number[] = [];
  for (let t = tickInterval; t < duration; t += tickInterval) ticks.push(t);

  return (
    <div style={{ marginTop: 16 }}>
      {/* Video player */}
      <div style={{ marginBottom: 16 }}>
        {proxyUrl ? (
          <video
            ref={videoRef}
            key={proxyUrl}
            src={proxyUrl}
            controls
            aria-label="Proxy video player"
            style={{ width: "100%", maxHeight: 500, background: "#000", borderRadius: 8, display: "block" }}
          />
        ) : (
          <div
            style={{
              height: 280,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#111",
              borderRadius: 8,
              color: "#444",
              fontSize: 14,
            }}
          >
            Generate a proxy to enable playback
          </div>
        )}
      </div>

      {/* Playhead time */}
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#666", marginBottom: 4 }}>
        <span>{formatTime(playhead)}</span>
        <span>{formatTime(duration)}</span>
      </div>

      {/* Timeline track */}
      <div
        ref={trackRef}
        onClick={handleTrackClick}
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDragging(null)}
        onPointerLeave={() => { setHoverTime(null); setDragging(null); }}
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
        {/* Ticks */}
        {ticks.map((t) => (
          <div key={`tick-${t}`}>
            <div style={{ position: "absolute", left: `${(t / duration) * 100}%`, top: 0, bottom: 0, width: 1, background: "#252525", pointerEvents: "none" }} />
            <div style={{ position: "absolute", left: `${(t / duration) * 100}%`, top: 2, fontSize: 9, color: "#444", transform: "translateX(-50%)", pointerEvents: "none" }}>
              {formatTime(t)}
            </div>
          </div>
        ))}

        {/* Highlight regions */}
        {highlights.map((hl, idx) => {
          const adj = adjustments[hl.id];
          const startSec = adj?.startSec ?? hl.startSec;
          const endSec = adj?.endSec ?? hl.endSec;
          const color = REGION_PALETTE[idx % REGION_PALETTE.length];
          const isSelected = selectedHighlightIds.has(hl.id);
          return (
            <div
              key={hl.id}
              onClick={(e) => { e.stopPropagation(); toggleHighlightSelected(hl.id); }}
              title={`${formatTime(startSec)} – ${formatTime(endSec)} | ${(hl.tags ?? []).join(", ") || "highlight"} | score: ${hl.score}`}
              style={{
                position: "absolute",
                left: `${(startSec / duration) * 100}%`,
                width: `${((endSec - startSec) / duration) * 100}%`,
                top: 14,
                bottom: 14,
                background: color + (isSelected ? "55" : "22"),
                border: `1px solid ${color}`,
                borderRadius: 3,
                cursor: "pointer",
              }}
            >
              <div onPointerDown={(e) => handleEdgeDown(e, hl.id, "start")} style={{ position: "absolute", left: -4, top: 0, bottom: 0, width: 8, cursor: "ew-resize", background: color, borderRadius: 3, opacity: dragging?.id === hl.id && dragging.edge === "start" ? 1 : 0.6 }} />
              <div onPointerDown={(e) => handleEdgeDown(e, hl.id, "end")} style={{ position: "absolute", right: -4, top: 0, bottom: 0, width: 8, cursor: "ew-resize", background: color, borderRadius: 3, opacity: dragging?.id === hl.id && dragging.edge === "end" ? 1 : 0.6 }} />
            </div>
          );
        })}

        {/* Event markers */}
        {events
          .filter((ev: IngestedEvent) => typeof ev.offsetSec === "number" && ev.offsetSec >= 0)
          .map((ev: IngestedEvent, i) => {
            const color = eventColor(ev.name);
            return (
              <div
                key={`ev-${i}`}
                onMouseEnter={() => setHoveredEventIdx(i)}
                onMouseLeave={() => setHoveredEventIdx(null)}
                style={{ position: "absolute", left: `${((ev.offsetSec as number) / duration) * 100}%`, bottom: 4, width: 6, height: 6, borderRadius: "50%", background: color, transform: "translateX(-50%)", cursor: "default" }}
              >
                {hoveredEventIdx === i && (
                  <div className="timeline-tooltip" style={{ bottom: 12 }}>
                    {ev.name} @ {formatTime(ev.offsetSec as number)}
                  </div>
                )}
              </div>
            );
          })}

        {/* Hover tooltip */}
        {hoverTime && !dragging && (
          <div className="timeline-tooltip" style={{ left: hoverTime.x, top: -24 }}>
            {formatTime(hoverTime.time)}
          </div>
        )}

        {/* Playhead */}
        <div style={{ position: "absolute", left: `${duration > 0 ? (playhead / duration) * 100 : 0}%`, top: 0, bottom: 0, width: 2, background: "#fff", pointerEvents: "none", transition: dragging ? "none" : "left 0.1s linear" }} />
      </div>

      <div style={{ fontSize: 11, color: "#555", marginTop: 4 }}>
        {highlights.length} region{highlights.length !== 1 ? "s" : ""} · {events.length} event{events.length !== 1 ? "s" : ""} · Click region to select · Drag edges to adjust
        {" "}<span style={{ color: "#e44" }}>●</span> kill
        {" "}<span style={{ color: "#e90" }}>●</span> assist
        {" "}<span style={{ color: "#48f" }}>●</span> other
        {" "}<span style={{ color: "#888" }}>●</span> death
      </div>
    </div>
  );
}
