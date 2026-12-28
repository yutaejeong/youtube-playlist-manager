"use client";

import { atom, useAtom, useSetAtom, useStore } from "jotai";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useMode } from "@/hooks/data";
import { loadYT } from "@/lib/youtube";
import { playerAtom, recentAtom } from "@/store/atoms";

export const repeatAtom = atom(false);

/** YouTube 플레이어 하나를 host 안에 만들고 대기열과 이어 붙인다 */
export function usePlayer(host: RefObject<HTMLElement>) {
  const store = useStore();
  const mode = useMode();
  const [player, setPlayer] = useAtom(playerAtom);
  const setRecent = useSetAtom(recentAtom);
  const [repeat, setRepeat] = useAtom(repeatAtom);
  const yt = useRef<any>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState({ cur: 0, total: 0 });
  const queue = player?.queue ?? [];
  const index = player?.index ?? 0;
  const cur = queue[index];

  const go = useCallback(
    (delta: number) =>
      setPlayer((p) => {
        if (!p) return p;
        let i = p.index + delta;
        if (i >= p.queue.length) {
          if (!store.get(repeatAtom)) return p;
          i = 0;
        }
        return { ...p, index: Math.max(0, i) };
      }),
    [setPlayer, store],
  );

  useEffect(() => {
    if (!cur || !host.current) return;
    let cancelled = false;
    setTime({ cur: 0, total: 0 });
    loadYT().then((YT) => {
      if (cancelled || !host.current) return;
      if (yt.current?.loadVideoById) {
        yt.current.loadVideoById(cur.videoId);
        return;
      }
      const el = document.createElement("div");
      host.current.replaceChildren(el);
      yt.current = new YT.Player(el, {
        videoId: cur.videoId,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, rel: 0, playsinline: 1 },
        events: {
          onStateChange: (e: any) => {
            setPlaying(e.data === 1 || e.data === 3);
            if (e.data === 0) go(1);
          },
          onError: () => setTimeout(() => go(1), 1500),
        },
      });
    });
    setRecent((r) => ({
      ...r,
      [mode]: [
        { playlistId: "", videoId: cur.videoId, title: cur.title, thumbnail: cur.thumbnail, at: Date.now() },
        ...(r[mode] ?? []).filter((x) => x.videoId !== cur.videoId),
      ].slice(0, 30),
    }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur?.videoId]);

  useEffect(
    () => () => {
      try {
        yt.current?.destroy();
      } catch {}
      yt.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const p = yt.current;
      if (p?.getDuration) setTime({ cur: p.getCurrentTime() || 0, total: p.getDuration() || 0 });
    }, 500);
    return () => clearInterval(t);
  }, [playing]);

  return {
    cur,
    queue,
    index,
    source: player?.sourceTitle,
    playing,
    time,
    repeat,
    toggleRepeat: () => setRepeat((v) => !v),
    canPrev: index > 0,
    canNext: repeat || index < queue.length - 1,
    prev: () => go(-1),
    next: () => go(1),
    jump: (i: number) => setPlayer((p) => (p ? { ...p, index: i } : p)),
    toggle: () => (playing ? yt.current?.pauseVideo?.() : yt.current?.playVideo?.()),
    seek: (sec: number) => {
      yt.current?.seekTo?.(sec, true);
      setTime((t) => ({ ...t, cur: sec }));
    },
    shuffle: () =>
      setPlayer((p) => {
        if (!p) return p;
        const rest = p.queue.filter((_, i) => i !== p.index);
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        return { ...p, queue: [p.queue[p.index], ...rest], index: 0 };
      }),
    stop: () => setPlayer(null),
  };
}
export type PlayerApi = ReturnType<typeof usePlayer>;
