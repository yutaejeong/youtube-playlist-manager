"use client";

import { useRef } from "react";
import { friendlyError } from "@/lib/backend/types";
import { formatCompact, formatTotalDuration, privacyLabel } from "@/lib/format";
import type { PlaylistItem } from "@/lib/types";
import { BACK, useBack } from "@/mobile/back";
import { useDrag, useLongPress } from "@/mobile/gestures";
import { useNav } from "@/mobile/nav";
import { Thumb } from "@/mobile/Thumb";
import { usePlaylistPage } from "@/mobile/usePlaylistPage";
import { Icon } from "./icons";
import { Empty, IconButton, Loading, Screen } from "./Screen";

type Page = ReturnType<typeof usePlaylistPage>;

function VideoRow({ it, i, p }: { it: PlaylistItem; i: number; p: Page }) {
  const box = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const selecting = !!p.sel;
  const checked = !!p.sel?.has(it.id);
  const menu = () =>
    p.act.menu(
      null,
      p.act.videoMenu(it, {
        readOnly: p.readOnly,
        playlistTitle: p.playlist?.title,
        reorder: p.canReorder,
        count: p.items.length,
        play: () => p.playAt(i),
      }),
      { title: it.title, subtitle: it.channelTitle, thumb: it.thumbnail },
    );
  const press = useLongPress(
    () => {
      navigator.vibrate?.(15);
      if (selecting) p.toggle(it.id);
      else p.startSelect(it.id);
    },
    () => (selecting ? p.toggle(it.id) : it.unavailable ? menu() : p.playAt(i)),
  );
  // 옆으로 밀어서 삭제
  useDrag(box, {
    axis: "x",
    enabled: !p.readOnly && !selecting,
    begin: () => {
      front.current!.style.transition = "none";
      return true;
    },
    move: ({ dx }) => {
      front.current!.style.transform = `translateX(${dx}px)`;
      const far = Math.abs(dx) > box.current!.offsetWidth * 0.4;
      box.current!.dataset.swipe = dx > 0 ? "right" : "left";
      if (far !== (box.current!.dataset.armed !== undefined)) {
        box.current!.toggleAttribute("data-armed", far);
        navigator.vibrate?.(8);
      }
    },
    end: ({ dx, vx }) => {
      const el = front.current!;
      const w = box.current!.offsetWidth;
      el.style.transition = "";
      const go = Math.abs(dx) > w * 0.4 || (Math.abs(vx) > 0.8 && Math.abs(dx) > 60);
      box.current!.removeAttribute("data-armed");
      if (!go) {
        el.style.transform = "";
        return;
      }
      el.style.transform = `translateX(${dx > 0 ? w : -w}px)`;
      void p.act.removeVideos([it]).finally(() => {
        if (front.current) front.current.style.transform = "";
      });
    },
  });
  return (
    <div ref={box} className="swipe" data-row>
      <span className="swipe-bg" aria-hidden>
        <Icon n="trash" />
        <Icon n="trash" />
      </span>
      <div ref={front} className="row r" role={selecting ? "checkbox" : "button"} aria-checked={selecting ? checked : undefined} tabIndex={0} data-checked={checked || undefined} {...press}>
        {p.canReorder && !selecting && (
          <span className="handle" aria-label="순서 바꾸기" {...p.handle(i)} onClick={(e) => e.stopPropagation()}>
            <Icon n="drag" />
          </span>
        )}
        <span className="pick-thumb">
          <Thumb src={it.thumbnail} duration={it.durationSec} off={it.unavailable} />
          {checked && (
            <span className="tick">
              <Icon n="check" />
            </span>
          )}
        </span>
        <span className="row-text">
          <span className="row-title two">{it.title}</span>
          <span className="row-sub">
            {it.unavailable ? "볼 수 없는 동영상" : [it.channelTitle, it.viewCount !== undefined && `조회수 ${formatCompact(it.viewCount)}회`].filter(Boolean).join(" · ")}
          </span>
        </span>
        {!selecting && (
          <span data-nolong onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
            <IconButton n="more" label={`${it.title} 메뉴`} onClick={menu} />
          </span>
        )}
      </div>
    </div>
  );
}

export function PlaylistScreen({ id, pane }: { id: string; pane?: boolean }) {
  const p = usePlaylistPage(id);
  const nav = useNav();
  const pl = p.playlist;
  useBack(!!p.sel, BACK.select, p.endSelect);
  const n = p.selected.length;

  if (p.notFound || p.error)
    return (
      <Screen title="플레이리스트" onBack={nav.pop}>
        <Empty
          icon="warning"
          title="불러오지 못했습니다"
          text={p.error ? friendlyError(p.error) : "플레이리스트가 삭제되었거나 볼 수 있는 권한이 없습니다."}
          action={
            <button className="btn tonal r" onClick={p.retry}>
              다시 시도
            </button>
          }
        />
      </Screen>
    );

  return (
    <Screen
      title={pl?.title ?? ""}
      onBack={pane ? undefined : nav.pop}
      onRefresh={async () => p.retry()}
      bar={
        p.sel ? (
          <header className="bar selecting">
            <IconButton n="close" label="선택 끝내기" onClick={p.endSelect} />
            <h1 className="bar-title">{n ? `${n}개 선택` : "항목 선택"}</h1>
            <IconButton n="selectAll" label="모두 선택" onClick={p.selectAll} />
            <IconButton n="folderAdd" label="다른 플레이리스트에 추가" disabled={!n} onClick={() => void p.sendSelected("copy")} />
            {!p.readOnly && (
              <>
                <IconButton n="move" label="이동" disabled={!n} onClick={() => void p.sendSelected("move")} />
                <IconButton n="trash" label="삭제" disabled={!n} onClick={() => void p.removeSelected()} />
              </>
            )}
          </header>
        ) : undefined
      }
      actions={
        pl && (
          <>
            {!p.readOnly && <IconButton n="add" label="URL로 동영상 추가" onClick={() => void p.act.addByUrl(pl)} />}
            <IconButton n="more" label="더보기" onClick={(e) => p.act.menu(e.currentTarget, p.toolsMenu())} />
          </>
        )
      }
    >
      {pl && (
        <section className="hero">
          <Thumb src={pl.thumbnail} />
          <div>
            <h1>{pl.title}</h1>
            <p>
              {pl.special === "likes" ? "읽기 전용" : privacyLabel(pl.privacy)} · 동영상 {pl.itemCount}개{p.totalSec ? ` · ${formatTotalDuration(p.totalSec)}` : ""}
            </p>
            {pl.description && <p className="desc">{pl.description}</p>}
          </div>
          <div className="hero-actions">
            <button className="btn filled big r" disabled={!p.items.length} onClick={() => p.playAt(0)}>
              <Icon n="play" /> 재생
            </button>
            <button className="btn tonal big r" disabled={!p.items.length} onClick={() => void p.act.playPlaylist(pl, true)}>
              <Icon n="shuffle" /> 셔플
            </button>
          </div>
        </section>
      )}
      {p.items.length > 1 && (
        <button className="chip r" onClick={(e) => p.act.menu(e.currentTarget, p.act.sortMenu("videoSort"))}>
          <Icon n="sort" size={18} /> 정렬
        </button>
      )}
      {p.loading ? (
        <Loading />
      ) : p.items.length ? (
        <div className="rows">
          {p.items.map((it, i) => (
            <VideoRow key={it.id} it={it} i={i} p={p} />
          ))}
        </div>
      ) : (
        <Empty
          icon="queue"
          title="동영상이 없습니다"
          text="YouTube 링크를 붙여넣어 동영상을 추가해 보세요."
          action={
            pl && !p.readOnly ? (
              <button className="btn tonal r" onClick={() => void p.act.addByUrl(pl)}>
                URL로 추가
              </button>
            ) : undefined
          }
        />
      )}
    </Screen>
  );
}
