'use client';
import { useEffect, useEffectEvent, useState } from 'react';

// One voice at a time for the whole page, so a new line always cuts off the previous one.
let shared: HTMLAudioElement | null = null;

// Plays the recording for the current dialogue line. `src` is null when the line has no recording,
// sound is muted or a card is covering the dialogue; the typewriter then runs as before.
export function useVoice({ lineKey, src, next, onProgress }: { lineKey: string; src: string | null; next: string | null; onProgress: (fraction: number) => void }) {
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  // A line whose recording finished, failed or took too long to start: the text no longer waits for it.
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const report = useEffectEvent(onProgress);
  useEffect(() => {
    if (!src) return;
    const audio = shared ??= new Audio();
    let frame = 0, live = true;
    const settle = () => { if (live) setSettledKey(lineKey); };
    const slow = setTimeout(settle, 1200);
    const tick = () => { if (audio.duration > 0) report(audio.currentTime / audio.duration); frame = requestAnimationFrame(tick); };
    const start = () => audio.play().catch(() => {
      // Browsers block sound until the visitor taps the page: show the text now, and try again on their first tap or key press.
      if (!live) return;
      settle();
      const retry = () => { if (live) audio.play().catch(() => {}); };
      window.addEventListener('pointerdown', retry, { once: true });
      window.addEventListener('keydown', retry, { once: true });
    });
    audio.onplaying = () => { if (!live) return; clearTimeout(slow); setPlayingKey(lineKey); cancelAnimationFrame(frame); frame = requestAnimationFrame(tick); };
    audio.onended = () => { cancelAnimationFrame(frame); report(1); setPlayingKey(null); settle(); };
    audio.onerror = () => { cancelAnimationFrame(frame); setPlayingKey(null); settle(); };
    audio.src = src;
    start();
    return () => {
      live = false; clearTimeout(slow); cancelAnimationFrame(frame);
      audio.onplaying = audio.onended = audio.onerror = null;
      audio.pause(); setPlayingKey(null);
    };
  }, [lineKey, src]);
  // Fetch the next line's recording ahead of time so it starts without a gap.
  useEffect(() => {
    if (!next) return;
    const upcoming = new Audio();
    upcoming.preload = 'auto'; upcoming.src = next;
  }, [next]);
  const playing = playingKey === lineKey;
  return { playing, waiting: !!src && !playing && settledKey !== lineKey };
}
