import { useEffect, useRef } from "react";
import { Layout } from "./components/Layout";
import { SessionPicker } from "./SessionPicker";
import { Timeline } from "./Timeline";
import { SessionPanel } from "./components/SessionPanel";
import { ExportPanel } from "./components/ExportPanel";
import { useSessionStore } from "./stores/sessionStore";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";

export function App() {
  const fetchSessions = useSessionStore((s) => s.fetchSessions);
  const selected = useSessionStore((s) => s.selected);
  const highlights = useSessionStore((s) => s.highlights);
  const clearHighlightSelection = useSessionStore((s) => s.clearHighlightSelection);

  const videoRef = useRef<HTMLVideoElement>(null);

  // Poll for session updates every 2.5s
  useEffect(() => {
    fetchSessions().catch(console.error);
    const id = setInterval(() => fetchSessions().catch(() => {}), 2500);
    return () => clearInterval(id);
  }, [fetchSessions]);

  useKeyboardShortcuts({ videoRef, highlights, clearSelection: clearHighlightSelection });

  return (
    <Layout sidebar={<SessionPicker />}>
      {selected ? (
        <>
          <Timeline videoRef={videoRef} />
          <SessionPanel />
          <ExportPanel />
        </>
      ) : (
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#444",
            fontSize: 16,
          }}
        >
          Select a session to begin
        </div>
      )}
    </Layout>
  );
}
