import type { ReactNode } from "react";

export function Layout({
  sidebar,
  children,
}: {
  sidebar: ReactNode;
  children: ReactNode;
}) {
  return (
    <div style={{ display: "flex", height: "100vh", background: "#0a0a0a" }}>
      <aside
        style={{
          width: 300,
          borderRight: "1px solid #222",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "16px",
            borderBottom: "1px solid #222",
            fontWeight: 700,
            fontSize: 18,
            color: "#e44",
            letterSpacing: 1,
          }}
        >
          SPIDEY CUTTER
        </div>
        {sidebar}
      </aside>
      <main style={{ flex: 1, overflow: "auto", padding: 24 }}>{children}</main>
    </div>
  );
}
