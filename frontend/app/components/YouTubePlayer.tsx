"use client";

import { useEffect, useRef } from "react";

interface Player {
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, options: object) => Player; PlayerState: { ENDED: number } };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiReady: Promise<void> | null = null;
function loadApi(): Promise<void> {
  apiReady ??= new Promise(resolve => {
    if (window.YT?.Player) return resolve();
    window.onYouTubeIframeAPIReady = () => resolve();
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });
  return apiReady;
}

interface Props {
  videoId: string;
  title: string;
  /** Saved progress, used once to resume the video. */
  startPercent: number;
  /** Called with the position reached, 0-100, every few seconds while playing. */
  onProgress: (percent: number) => void;
}

export default function YouTubePlayer({ videoId, title, startPercent, onProgress }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const report = useRef(onProgress);
  const start = useRef(startPercent);
  useEffect(() => { report.current = onProgress; }, [onProgress]);

  useEffect(() => {
    let player: Player | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;

    loadApi().then(() => {
      if (cancelled || !holder.current) return;
      const el = document.createElement("div");
      holder.current.replaceChildren(el);
      player = new window.YT!.Player(el, {
        videoId,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: { rel: 0 },
        events: {
          onReady: (e: any) => {
            e.target.getIframe().title = title;
            if (start.current > 0 && start.current < 100) {
              e.target.cueVideoById({ videoId, startSeconds: (e.target.getDuration() * start.current) / 100 });
            }
            timer = setInterval(() => {
              const length = e.target.getDuration();
              // 99 at most: only reaching the end finishes the course
              if (length && e.target.getPlayerState() === 1) {
                report.current(Math.min(99, Math.floor((e.target.getCurrentTime() / length) * 100)));
              }
            }, 5000);
          },
          onStateChange: (e: any) => {
            if (e.data === window.YT!.PlayerState.ENDED) report.current(100);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      clearInterval(timer);
      try { player?.destroy(); } catch {}
    };
  }, [videoId, title]);

  return <div ref={holder} className="aspect-video w-full bg-black" />;
}
