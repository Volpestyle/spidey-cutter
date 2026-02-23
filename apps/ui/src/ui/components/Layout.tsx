import type { ReactNode } from "react";
import { useSessionStore } from "../stores/sessionStore";
import { ToastContainer } from "./Toast";
import { KeyboardShortcutsHelp } from "./KeyboardShortcutsHelp";

export function Layout({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children: ReactNode;
}) {
  const sidebarOpen = useSessionStore((s) => s.sidebarOpen);
  const toggleSidebar = useSessionStore((s) => s.toggleSidebar);

  return (
    <div style={{ display: "flex", height: "100vh", background: "#0a0a0a" }}>
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={toggleSidebar}
          style={{
            display: "none",
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            zIndex: 90,
          }}
        />
      )}

      <aside
        role="complementary"
        aria-label="Session library sidebar"
        aria-expanded={sidebarOpen}
        style={{
          width: sidebarOpen ? 300 : 0,
          minWidth: sidebarOpen ? 300 : 0,
          borderRight: sidebarOpen ? "1px solid #222" : "none",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          transition: "width 0.2s ease, min-width 0.2s ease",
          zIndex: 100,
          background: "#0a0a0a",
        }}
      >
        <div
          style={{
            padding: "16px",
            borderBottom: "1px solid #222",
            fontWeight: 700,
            fontSize: 16,
            color: "#e44",
            letterSpacing: 1,
          }}
        >
          GHS
        </div>
        {sidebar}
      </aside>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Header bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "8px 16px",
            borderBottom: "1px solid #181818",
            flexShrink: 0,
          }}
        >
          <button
            onClick={toggleSidebar}
            aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
            style={{
              background: "none",
              border: "none",
              color: "#888",
              fontSize: 20,
              cursor: "pointer",
              padding: "4px 8px",
              borderRadius: 4,
              lineHeight: 1,
            }}
          >
            {sidebarOpen ? "\u2715" : "\u2630"}
          </button>
          <span style={{ fontSize: 13, color: "#555", fontWeight: 600, letterSpacing: 0.5 }}>
            Gameplay Highlight Suite
          </span>
          <KeyboardShortcutsHelp />
        </div>

        <main style={{ flex: 1, overflow: "auto", padding: 24 }}>{children}</main>
      </div>

      <ToastContainer />

      {/* Responsive styles */}
      <style>{`
        @media (max-width: 767px) {
          .sidebar-backdrop { display: block !important; }
          aside[role="complementary"] {
            position: fixed !important;
            top: 0;
            left: 0;
            bottom: 0;
            z-index: 100;
          }
        }
      `}</style>
    </div>
  );
}
