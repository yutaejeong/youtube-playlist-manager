"use client";

import {
  Next20Filled,
  Open20Regular,
  Previous20Filled,
  ArrowRepeatAll20Regular,
  ArrowShuffle20Regular,
  TextBulletListLtr20Regular,
} from "@fluentui/react-icons";
import { useAtom, useSetAtom } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";
import { videoUrl } from "@/lib/format";
import { playerAtom, recentAtom, sessionAtom } from "@/store/atoms";
import { useAtomValue } from "jotai";
import { PlayerAppIcon, Thumb } from "../icons";
import { Window, WindowControls, useWin } from "../shell/Window";


declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytPromise: Promise<any> | null = null;
function loadYT(): Promise<any> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytPromise) return ytPromise;
  ytPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  });
  return ytPromise;
}

function PlayerBody() {
  const [player, setPlayer] = useAtom(playerAtom);
  const win = useWin();
  const setRecent = useSetAtom(recentAtom);
  const mode = useAtomValue(sessionAtom)?.mode ?? "demo";
  const host = useRef<HTMLDivElement>(null);
  const yt = useRef<any>(null);
  const [repeat, setRepeat] = useState(false);
  const [showQueue, setShowQueue] = useState(true);
  const queue = player?.queue ?? [];
  const index = player?.index ?? 0;
  const cur = queue[index];

  const go = useCallback(
    (delta: number) => {
      setPlayer((p) => {
        if (!p) return p;
        let i = p.index + delta;
        if (i >= p.queue.length) i = repeat ? 0 : p.queue.length - 1;
        if (i < 0) i = 0;
        return { ...p, index: i };
      });
    },
    [setPlayer, repeat],
  );
  const goRef = useRef(go);
  goRef.current = go;
  const isLast = index >= queue.length - 1;
  const lastRef = useRef(isLast);
  lastRef.current = isLast && !repeat;

  useEffect(() => {
    if (!cur || !host.current) return;
    let cancelled = false;
    loadYT().then((YT) => {
      if (cancelled) return;
      if (yt.current) {
        yt.current.loadVideoById(cur.videoId);
        return;
      }
      const el = document.createElement("div");
      host.current!.innerHTML = "";
      host.current!.appendChild(el);
      yt.current = new YT.Player(el, {
        videoId: cur.videoId,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onStateChange: (e: any) => {
            if (e.data === 0 && !lastRef.current) goRef.current(1);
          },
          onError: () => {
            if (!lastRef.current) setTimeout(() => goRef.current(1), 1500);
          },
        },
      });
    });
    setRecent((r) => {
      const list = (r[mode] ?? []).filter((x) => x.videoId !== cur.videoId);
      return {
        ...r,
        [mode]: [{ playlistId: "", videoId: cur.videoId, title: cur.title, thumbnail: cur.thumbnail, at: Date.now() }, ...list].slice(0, 30),
      };
    });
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

  const shuffleQueue = () => {
    setPlayer((p) => {
      if (!p) return p;
      const curItem = p.queue[p.index];
      const rest = p.queue.filter((_, i) => i !== p.index).sort(() => Math.random() - 0.5);
      return { ...p, queue: [curItem, ...rest], index: 0 };
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#111] text-white">
      <div className="flex h-9 shrink-0 items-center pl-3 text-[12px]" style={{ background: "#1c1c1c" }} onPointerDown={win.startDrag} onDoubleClick={win.toggleMax}>
        <PlayerAppIcon size={16} />
        <span className="ml-2 flex-1 truncate text-white/85">미디어 플레이어{cur ? ` — ${cur.title}` : ""}</span>
        <div className="h-9 text-white">
          <WindowControls />
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div ref={host} className="min-h-0 flex-1 bg-black [&>iframe]:h-full [&>iframe]:w-full" />
          <div className="flex shrink-0 items-center gap-2 px-3 py-2" style={{ background: "#1c1c1c" }}>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold">{cur?.title}</div>
              <div className="truncate text-[12px] text-white/60">
                {cur?.channelTitle} · {index + 1}/{queue.length}
                {player?.sourceTitle ? ` · ${player.sourceTitle}` : ""}
              </div>
            </div>
            <button className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10" title="무작위 섞기" onClick={shuffleQueue}>
              <ArrowShuffle20Regular />
            </button>
            <button className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-30" title="이전" disabled={index === 0} onClick={() => go(-1)}>
              <Previous20Filled />
            </button>
            <button className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-30" title="다음" disabled={isLast && !repeat} onClick={() => go(1)}>
              <Next20Filled />
            </button>
            <button
              className={`flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 ${repeat ? "text-[#60cdff]" : ""}`}
              title="반복"
              onClick={() => setRepeat((v) => !v)}
            >
              <ArrowRepeatAll20Regular />
            </button>
            {cur && (
              <a className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10" title="YouTube에서 열기" href={videoUrl(cur.videoId)} target="_blank" rel="noreferrer">
                <Open20Regular />
              </a>
            )}
            <button
              className={`hidden h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 sm:flex ${showQueue ? "text-[#60cdff]" : ""}`}
              title="재생 대기열"
              onClick={() => setShowQueue((v) => !v)}
            >
              <TextBulletListLtr20Regular />
            </button>
          </div>
        </div>
        {showQueue && queue.length > 1 && (
          <div className="scroll hidden w-[260px] shrink-0 border-l border-white/10 sm:block" style={{ background: "#181818" }}>
            <div className="sticky top-0 z-10 px-3 py-2 text-[12px] font-semibold text-white/70" style={{ background: "#181818" }}>
              재생 대기열 ({queue.length})
            </div>
            {queue.map((q, i) => (
              <button
                key={`${q.videoId}-${i}`}
                className={`flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-white/10 ${i === index ? "bg-white/15" : ""}`}
                onClick={() => setPlayer((p) => (p ? { ...p, index: i } : p))}
              >
                <span className="w-5 shrink-0 text-right text-[11px] text-white/50">{i === index ? "▶" : i + 1}</span>
                <span className="w-16 shrink-0">
                  <Thumb src={q.thumbnail} rounded={3} showDuration={false} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[12px] leading-4">{q.title}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function MediaPlayer() {
  const [player, setPlayer] = useAtom(playerAtom);
  if (!player) return null;
  return (
    <Window id="player" label="미디어 플레이어" minW={420} minH={300} onClose={() => setPlayer(null)}>
      <PlayerBody />
    </Window>
  );
}
