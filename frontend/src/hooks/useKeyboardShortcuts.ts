import { useEffect } from "react";
import type { Highlight } from "../types";

interface ShortcutOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  highlights: Highlight[];
  undo: () => void;
  redo: () => void;
  reelPlaying: boolean;
  setReelPlaying: (playing: boolean) => void;
}

export function useKeyboardShortcuts({
  videoRef,
  highlights,
  undo,
  redo,
  reelPlaying,
  setReelPlaying,
}: ShortcutOptions) {
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

      const vid = videoRef.current;

      switch (e.key) {
        case " ": {
          e.preventDefault();
          if (vid) {
            if (vid.paused) vid.play();
            else vid.pause();
          }
          break;
        }
        case "ArrowLeft": {
          e.preventDefault();
          if (vid) vid.currentTime = Math.max(0, vid.currentTime - (e.shiftKey ? 15 : 5));
          break;
        }
        case "ArrowRight": {
          e.preventDefault();
          if (vid) vid.currentTime += e.shiftKey ? 15 : 5;
          break;
        }
        case "Escape": {
          if (reelPlaying) {
            setReelPlaying(false);
            if (vid) vid.pause();
          }
          break;
        }
        case "z":
        case "Z": {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            if (e.shiftKey) redo();
            else undo();
          }
          break;
        }
        default: {
          // 1-9 → jump to highlight N
          const num = parseInt(e.key);
          if (num >= 1 && num <= 9 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const hl = highlights[num - 1];
            if (hl && vid) {
              vid.currentTime = hl.start;
              vid.play();
            }
          }
        }
      }
    }

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [videoRef, highlights, undo, redo, reelPlaying, setReelPlaying]);
}
