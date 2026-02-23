import { useEffect } from "react";
import { useToastStore, type Toast } from "../stores/toastStore";

const TYPE_COLORS: Record<string, string> = {
  success: "#4c6",
  error: "#e44",
  info: "#48f",
};

function ToastItem({ toast }: { toast: Toast }) {
  const removeToast = useToastStore((s) => s.removeToast);

  useEffect(() => {
    const timer = setTimeout(() => removeToast(toast.id), 4000);
    return () => clearTimeout(timer);
  }, [toast.id, removeToast]);

  const borderColor = TYPE_COLORS[toast.type] || TYPE_COLORS.info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="toast-slide-in"
      style={{
        background: "#1a1a1a",
        borderLeft: `4px solid ${borderColor}`,
        borderRadius: 6,
        padding: "10px 36px 10px 14px",
        fontSize: 13,
        color: "#ddd",
        position: "relative",
        boxShadow: "0 4px 16px rgba(0,0,0,0.5)",
        maxWidth: 360,
        wordBreak: "break-word",
      }}
    >
      {toast.message}
      <button
        onClick={() => removeToast(toast.id)}
        aria-label="Dismiss notification"
        style={{
          position: "absolute",
          top: 6,
          right: 8,
          background: "none",
          border: "none",
          color: "#666",
          fontSize: 16,
          cursor: "pointer",
          lineHeight: 1,
          padding: 2,
        }}
      >
        &times;
      </button>
    </div>
  );
}

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);

  if (toasts.length === 0) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: 20,
        right: 20,
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
