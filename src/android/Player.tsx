"use client";

import { useAtom } from "jotai";
import { useRef } from "react";
import { formatDuration, videoUrl } from "@/lib/format";
import { useActions } from "@/mobile/actions";
import { BACK, useBack } from "@/mobile/back";
import { useDrag } from "@/mobile/gestures";
import { playerExpandedAtom } from "@/mobile/nav";
import { usePlayer } from "@/mobile/player";
import { Thumb } from "@/mobile/Thumb";
import { Icon } from "./icons";
import { IconButton } from "./Screen";

export function Player() {
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const p = usePlayer(host);
  const act = useActions();
  const [open, setOpen] = useAtom(playerExpandedAtom);
  useBack(open, BACK.player, () => setOpen(false));
  useDrag(box, {
    axis: "y",
    begin: (e, d) => {
      const t = e.target as HTMLElement;
      if (open ? d.dy < 0 || (t.closest<HTMLElement>(".queue")?.scrollTop ?? 0) > 0 || t.closest("input") : d.dy > 0) return false;
      box.current!.style.transition = "none";
      return true;
    },
    move: ({ dy }) => {
      box.current!.style.transform = `translateY(${open ? Math.max(0, dy) : Math.max(-60, dy / 3)}px)`;
    },
    end: ({ dy, vy }) => {
      box.current!.style.transition = "";
      box.current!.style.transform = "";
      if (open ? dy > 140 || vy > 0.6 : dy < -30) setOpen(!open);
    },
  });
  if (!p.cur) return null;
  const { cur, time } = p;
  return (
    <section ref={box} className="player" data-open={open || undefined} aria-label="플레이어">
      <header className="player-head">
        <IconButton n="down" label="작게 보기" onClick={() => setOpen(false)} />
        <span>{p.source ?? "재생 중"}</span>
        <IconButton n="share" label="공유" onClick={() => void act.share(cur.title, videoUrl(cur.videoId))} />
      </header>
      <div className="player-video" ref={host} />
      <div className="player-mini" onClick={() => setOpen(true)}>
        <button className="player-mini-text" aria-label={`${cur.title} 크게 보기`}>
          <span>{cur.title}</span>
          <small>{cur.channelTitle || p.source}</small>
        </button>
        <span onClick={(e) => e.stopPropagation()}>
          <IconButton n={p.playing ? "pause" : "play"} label={p.playing ? "일시정지" : "재생"} onClick={p.toggle} />
          <IconButton n="close" label="닫기" onClick={p.stop} />
        </span>
        <i style={{ transform: `scaleX(${time.total ? time.cur / time.total : 0})` }} />
      </div>
      <div className="player-ctl">
        <h2>{cur.title}</h2>
        <p>{cur.channelTitle}</p>
        <input
          type="range"
          className="slider"
          aria-label="재생 위치"
          min={0}
          max={time.total || 1}
          step={1}
          value={time.cur}
          style={{ "--v": `${time.total ? (time.cur / time.total) * 100 : 0}%` } as React.CSSProperties}
          onChange={(e) => p.seek(Number(e.target.value))}
        />
        <div className="times">
          <span>{formatDuration(time.cur)}</span>
          <span>{formatDuration(time.total)}</span>
        </div>
        <div className="player-btns">
          <IconButton n="shuffle" label="대기열 섞기" onClick={p.shuffle} disabled={p.queue.length < 3} />
          <IconButton n="prev" label="이전" onClick={p.prev} disabled={!p.canPrev} />
          <button className="play-btn r" aria-label={p.playing ? "일시정지" : "재생"} data-playing={p.playing || undefined} onClick={p.toggle}>
            <Icon n={p.playing ? "pause" : "play"} size={36} />
          </button>
          <IconButton n="next" label="다음" onClick={p.next} disabled={!p.canNext} />
          <button className="icon-btn r" aria-label="반복" aria-pressed={p.repeat} onClick={p.toggleRepeat}>
            <Icon n="repeat" />
          </button>
        </div>
      </div>
      <div className="queue">
        <h3>
          다음 재생 <small>{p.index + 1} / {p.queue.length}</small>
        </h3>
        {p.queue.map((q, i) => (
          <button key={`${q.videoId}-${i}`} className="row r" data-active={i === p.index || undefined} onClick={() => p.jump(i)}>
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
