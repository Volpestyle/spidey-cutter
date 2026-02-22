import { useState } from "react";

const SHORTCUTS = [
  ["Space", "Play / Pause"],
  ["\u2190 / \u2192", "Seek \u00b15 seconds"],
  ["Shift + \u2190 / \u2192", "Seek \u00b115 seconds"],
  ["1\u20139", "Jump to highlight N"],
  ["Escape", "Stop reel playback"],
  ["Ctrl+Z", "Undo"],
  ["Ctrl+Shift+Z", "Redo"],
];

export function KeyboardShortcutsHelp() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Keyboard shortcuts"
        title="Keyboard shortcuts"
        style={{
          background: "#222",
          border: "1px solid #333",
          borderRadius: 6,
          color: "#888",
          fontSize: 14,
          fontWeight: 700,
          width: 32,
          height: 32,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        ?
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            zIndex: 10000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            role="dialog"
            aria-label="Keyboard shortcuts"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#1a1a1a",
              border: "1px solid #333",
              borderRadius: 10,
              padding: "24px 28px",
              minWidth: 340,
              maxWidth: 440,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <h2 style={{ fontSize: 16, fontWeight: 700, color: "#ddd", margin: 0 }}>
                Keyboard Shortcuts
              </h2>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close"
                style={{
                  background: "none",
                  border: "none",
                  color: "#666",
                  fontSize: 20,
                  cursor: "pointer",
                  padding: 4,
                }}
              >
                &times;
              </button>
            </div>

            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                {SHORTCUTS.map(([key, desc]) => (
                  <tr key={key}>
                    <td
                      style={{
                        padding: "6px 16px 6px 0",
                        fontSize: 13,
                        color: "#aaa",
                        fontFamily: "monospace",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {key}
                    </td>
                    <td style={{ padding: "6px 0", fontSize: 13, color: "#888" }}>
                      {desc}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
