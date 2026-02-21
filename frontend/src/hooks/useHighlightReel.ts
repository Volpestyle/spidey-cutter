import { useCallback, useRef, useState } from "react";
import type { Highlight } from "../types";

export function useHighlightReel(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  highlights: Highlight[],
) {
  const [playing, setPlaying] = useState(false);
  const idxRef = useRef(0);
  const listenerRef = useRef<(() => void) | null>(null);

  const cleanup = useCallback(() => {
    const vid = videoRef.current;
    if (vid && listenerRef.current) {
      vid.removeEventListener("timeupdate", listenerRef.current);
      listenerRef.current = null;
    }
  }, [videoRef]);

  const stop = useCallback(() => {
    cleanup();
    setPlaying(false);
    const vid = videoRef.current;
    if (vid) vid.pause();
  }, [videoRef, cleanup]);

  const play = useCallback(() => {
    if (!highlights.length) return;
    const vid = videoRef.current;
    if (!vid) return;

    // Clean up any previous listener
    cleanup();

    idxRef.current = 0;
    vid.currentTime = highlights[0].start;
    vid.play();
    setPlaying(true);

    const onTimeUpdate = () => {
      const idx = idxRef.current;
      if (idx >= highlights.length) {
        stop();
        return;
      }
      if (vid.currentTime >= highlights[idx].end) {
        idxRef.current++;
        if (idxRef.current < highlights.length) {
          vid.currentTime = highlights[idxRef.current].start;
        } else {
          stop();
        }
      }
    };

    listenerRef.current = onTimeUpdate;
    vid.addEventListener("timeupdate", onTimeUpdate);
  }, [highlights, videoRef, stop, cleanup]);

  return { play, stop, playing };
}
