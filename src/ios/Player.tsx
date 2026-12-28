"use client";

import { useAtom, useAtomValue } from "jotai";
import { useRef } from "react";
import { formatDuration, videoUrl } from "@/lib/format";
import { useActions } from "@/mobile/actions";
import { useDrag } from "@/mobile/gestures";
import { playerExpandedAtom } from "@/mobile/nav";
import { usePlayer } from "@/mobile/player";
import { Thumb } from "@/mobile/Thumb";
import { useAmbient } from "./ambient";
import { Icon } from "./icons";
import { barsMinAtom } from "./state";

export function Player() {
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const p = usePlayer(host);
  const act = useActions();
  const [open, setOpen] = useAtom(playerExpandedAtom);
  const min = useAtomValue(barsMinAtom);
  useDrag(box, {
    axis: "y",
    begin: (e, d) => {
      const t = e.target as HTMLElement;
      if (open ? d.dy < 0 || (t.closest<HTMLElement>(".queue")?.scrollTop ?? 0) > 0 || t.closest("input") : d.dy > 0) return false;
      box.current!.style.transition = "none";
      return true;
    },
    move: ({ dy }) => {
      box.current!.style.transform = `translateY(${open ? Math.max(0, dy) : Math.max(-50, dy / 3)}px)`;
    },
    end: ({ dy, vy }) => {
      box.current!.style.transition = "";
      box.current!.style.transform = "";
      if (open ? dy > 140 || vy > 0.5 : dy < -24) setOpen(!open);
    },
  });
  const ambient = useAmbient(p.cur?.thumbnail);
  if (!p.cur) return null;
  const { cur, time } = p;
  const pct = time.total ? (time.cur / time.total) * 100 : 0;
  return (
    <section ref={box} style={ambient} className="player glass" data-open={open || undefined} data-min={min || undefined} aria-label="지금 재생 중">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {cur.thumbnail && <img className="player-aura" src={cur.thumbnail} alt="" />}
      <button className="player-grip" aria-label="작게 보기" onClick={() => setOpen(false)} />
      <div className="player-video" ref={host} />
      <div className="player-mini" onClick={() => setOpen(true)}>
        <button className="player-mini-text" aria-label={`${cur.title} 크게 보기`}>
          <span>{cur.title}</span>
          <small>{cur.channelTitle || p.source}</small>
        </button>
        <button
          aria-label={p.playing ? "일시정지" : "재생"}
          onClick={(e) => {
            e.stopPropagation();
            p.toggle();
          }}
        >
          <Icon n={p.playing ? "pause" : "play"} size={24} />
        </button>
        <button
          className="mini-next"
          aria-label="다음"
          disabled={!p.canNext}
          onClick={(e) => {
            e.stopPropagation();
            p.next();
          }}
        >
          <Icon n="next" size={24} />
        </button>
      </div>
      <div className="player-ctl">
        <div className="player-title">
          <div>
            <h2>{cur.title}</h2>
            <p>{cur.channelTitle || p.source}</p>
          </div>
          <button aria-label="공유" onClick={() => void act.share(cur.title, videoUrl(cur.videoId))}>
            <Icon n="share" size={20} />
          </button>
          <button aria-label="재생 끝내기" onClick={p.stop}>
            <Icon n="close" size={18} />
          </button>
        </div>
        <input
          type="range"
          className="slider"
          aria-label="재생 위치"
          min={0}
          max={time.total || 1}
          step={1}
          value={time.cur}
          style={{ "--v": `${pct}%` } as React.CSSProperties}
          onChange={(e) => p.seek(Number(e.target.value))}
        />
        <div className="times">
          <span>{formatDuration(time.cur)}</span>
          <span>-{formatDuration(Math.max(0, time.total - time.cur))}</span>
        </div>
        <div className="player-btns">
          <button aria-label="대기열 섞기" disabled={p.queue.length < 3} onClick={p.shuffle}>
            <Icon n="shuffle" size={22} />
          </button>
          <button aria-label="이전" disabled={!p.canPrev} onClick={p.prev}>
            <Icon n="prev" size={36} />
          </button>
          <button aria-label={p.playing ? "일시정지" : "재생"} onClick={p.toggle}>
            <Icon n={p.playing ? "pause" : "play"} size={48} />
          </button>
          <button aria-label="다음" disabled={!p.canNext} onClick={p.next}>
            <Icon n="next" size={36} />
          </button>
          <button aria-label="반복" aria-pressed={p.repeat} onClick={p.toggleRepeat}>
            <Icon n="repeat" size={22} />
          </button>
        </div>
      </div>
      <div className="queue">
        <h3>다음에 재생</h3>
        {p.queue.map((q, i) => (
          <button key={`${q.videoId}-${i}`} className="row" data-active={i === p.index || undefined} onClick={() => p.jump(i)}>
            <Thumb src={q.thumbnail} />
            <span className="row-text">
              <span className="row-title">{q.title}</span>
              <span className="row-sub">{q.channelTitle}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
