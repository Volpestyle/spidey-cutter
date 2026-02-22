import { useEffect, useRef } from "react";
import { createSSE } from "../api/client";

export function useSSE(
  path: string | null,
  handlers: Record<string, (data: unknown) => void>,
  onConnectionError?: () => void,
) {
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!path) return;

    esRef.current = createSSE(path, handlers);

    if (onConnectionError) {
      esRef.current.onerror = () => {
        if (esRef.current?.readyState === EventSource.CLOSED) {
          onConnectionError();
        }
      };
    }

    return () => {
      esRef.current?.close();
      esRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  return esRef;
}
