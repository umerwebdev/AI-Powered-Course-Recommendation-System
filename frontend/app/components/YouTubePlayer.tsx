"use client";

import { useEffect, useRef } from "react";

interface Player {
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, options: object) => Player; PlayerState: { ENDED: number; PLAYING: number } };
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
  /** A video id, or a playlist id when isPlaylist is set */
  videoId: string;
  isPlaylist?: boolean;
  title: string;
  /** Saved progress, used once to resume the video. */
  startPercent: number;
  /** Called with the position reached, 0-100, every few seconds while playing. */
  onProgress: (percent: number) => void;
}

export default function YouTubePlayer({ videoId, isPlaylist = false, title, startPercent, onProgress }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const report = useRef(onProgress);
  const start = useRef(startPercent);
  useEffect(() => { report.current = onProgress; }, [onProgress]);

  useEffect(() => {
    let player: Player | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    let resumed = false;

    loadApi().then(() => {
      if (cancelled || !holder.current) return;
      const el = document.createElement("div");
      holder.current.replaceChildren(el);
      player = new window.YT!.Player(el, {
        ...(isPlaylist ? {} : { videoId }),
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: isPlaylist ? { rel: 0, listType: "playlist", list: videoId } : { rel: 0 },
        events: {
          onReady: (e: any) => {
            e.target.getIframe().title = title;
            if (start.current > 0 && start.current < 100 && !isPlaylist) {
              e.target.cueVideoById({ videoId, startSeconds: (e.target.getDuration() * start.current) / 100 });
            }
            timer = setInterval(() => {
              const length = e.target.getDuration();
              // 99 at most: only reaching the end finishes the course
              if (!length || e.target.getPlayerState() !== 1) return;
              const watched = e.target.getCurrentTime() / length;
              const videos = isPlaylist ? e.target.getPlaylist()?.length || 0 : 1;
              // In a playlist each video is an equal part of the course
              if (videos) report.current(Math.min(99, Math.floor(((isPlaylist ? e.target.getPlaylistIndex() : 0) + watched) / videos * 100)));
            }, 5000);
          },
          onStateChange: (e: any) => {
            const list: string[] | null = isPlaylist ? e.target.getPlaylist() : null;
            // Once they press play, go to the video they had reached
            if (e.data === window.YT!.PlayerState.PLAYING && list?.length && !resumed) {
              resumed = true;
              const reached = Math.floor((start.current / 100) * list.length);
              if (reached > 0 && start.current < 100) e.target.playVideoAt(reached);
            }
            const last = !isPlaylist || (list && e.target.getPlaylistIndex() === list.length - 1);
            if (e.data === window.YT!.PlayerState.ENDED && last) report.current(100);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      clearInterval(timer);
      try { player?.destroy(); } catch {}
    };
  }, [videoId, isPlaylist, title]);

  return <div ref={holder} className="aspect-video w-full bg-black" />;
}
