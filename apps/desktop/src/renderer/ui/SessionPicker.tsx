import { useSessionStore } from "./stores/sessionStore";
import type { Session } from "@ghs/shared";

const STATUS_COLORS: Record<string, string> = {
  recording: "#e44",
  stopping: "#e90",
  postprocess: "#e90",
  idle: "#555",
  finalized: "#4c6",
  error: "#c33",
};

function SkeletonItem() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "10px 16px" }}>
      <div className="skeleton" style={{ height: 13, width: "60%" }} />
      <div className="skeleton" style={{ height: 11, width: "35%" }} />
    </div>
  );
}

function statusLabel(s: Session) {
  return s.status.charAt(0).toUpperCase() + s.status.slice(1);
}

export function SessionPicker() {
  const sessions = useSessionStore((s) => s.sessions);
  const loadingSessions = useSessionStore((s) => s.loadingSessions);
  const selected = useSessionStore((s) => s.selected);
  const selectSession = useSessionStore((s) => s.selectSession);

  if (loadingSessions && sessions.length === 0) {
    return (
      <div style={{ flex: 1, overflowY: "auto" }}>
        <SkeletonItem />
        <SkeletonItem />
        <SkeletonItem />
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: "auto" }}>
      {sessions.length === 0 && (
        <div style={{ padding: 16, color: "#555", fontSize: 13 }}>
          No sessions yet. Start the daemon and your game.
        </div>
      )}
      {sessions.map((s) => {
        const active = selected?.id === s.id;
        const statusColor = STATUS_COLORS[s.status] ?? "#555";
        return (
          <div
            key={s.id}
            role="button"
            tabIndex={0}
            aria-label={`Select session ${s.id.slice(0, 8)}`}
            onClick={() => selectSession(s)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                selectSession(s);
              }
            }}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 4,
              padding: "10px 16px",
              cursor: "pointer",
              background: active ? "#151525" : "transparent",
              borderLeft: active ? "3px solid #e44" : "3px solid transparent",
              transition: "background 0.15s",
            }}
            onMouseEnter={(e) => {
              if (!active) (e.currentTarget as HTMLElement).style.background = "#111";
            }}
            onMouseLeave={(e) => {
              if (!active) (e.currentTarget as HTMLElement).style.background = "transparent";
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 13, color: "#ddd", fontFamily: "monospace" }}>
                {s.id.slice(0, 8)}
              </span>
              <span
                style={{
                  fontSize: 10,
                  color: statusColor,
                  border: `1px solid ${statusColor}`,
                  borderRadius: 3,
                  padding: "1px 5px",
                  letterSpacing: 0.5,
                  textTransform: "uppercase",
                }}
              >
                {statusLabel(s)}
              </span>
            </div>
            {(s.gameTitle || s.character) && (
              <div style={{ fontSize: 11, color: "#666" }}>
                {[s.gameTitle, s.character].filter(Boolean).join(" · ")}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
