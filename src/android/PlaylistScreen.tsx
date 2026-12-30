"use client";

import { Button, ListItem } from "os-native-ui";
import { memo, useRef } from "react";
import { friendlyError } from "@/lib/backend/types";
import { formatCompact, formatTotalDuration, privacyLabel } from "@/lib/format";
import type { PlaylistItem } from "@/lib/types";
import { BACK, useBack } from "@/mobile/back";
import { useDrag, useLongPress } from "@/mobile/gestures";
import { useNav } from "@/mobile/nav";
import { Thumb } from "@/mobile/Thumb";
import { usePlaylistPage } from "@/mobile/usePlaylistPage";
import { useRows, VideoList, type VideoRowProps } from "@/mobile/VideoList";
import { Icon } from "./icons";
import { Empty, IconButton, Loading, Screen } from "./Screen";


/** 긴 목록에서 고른 행만 다시 그리도록, 그리는 데 쓰는 값은 따로 받고 나머지는 누를 때 page에서 읽는다 */
const VideoRow = memo(function VideoRow({ it, i, page, selecting, checked, swipe }: VideoRowProps) {
  const menu = () =>
    page.current.act.menu(
      null,
      page.current.act.videoMenu(it, {
        readOnly: page.current.readOnly,
        playlistTitle: page.current.playlist?.title,
        reorder: page.current.canReorder,
        count: page.current.items.length,
        play: () => page.current.playAt(i),
      }),
      { title: it.title, subtitle: it.channelTitle, thumb: it.thumbnail },
    );
  const { onClick, ...press } = useLongPress(
    () => {
      navigator.vibrate?.(15);
      if (selecting) page.current.toggle(it.id);
      else page.current.startSelect(it.id);
    },
    () => (selecting ? page.current.toggle(it.id) : it.unavailable ? menu() : page.current.playAt(i)),
  );
  // 옆으로 밀어서 삭제. 묻지 않고 지우므로, 짧게 튕겨도 실행되는 패키지의 밀기 대신 폭의 40%를 넘겨야 하는 이 손짓을 쓴다
  const row = useRef<HTMLLIElement>(null);
  useDrag(row, {
    axis: "x",
    enabled: swipe,
    begin: () => {
      row.current!.dataset.pulled = "";
      return true;
    },
    move: ({ dx }) => {
      const el = row.current!;
      el.style.setProperty("--x", `${dx}px`);
      el.dataset.dir = dx > 0 ? "right" : "left";
      const far = Math.abs(dx) > el.offsetWidth * 0.4;
      if (far !== (el.dataset.far !== undefined)) {
        el.toggleAttribute("data-far", far);
        navigator.vibrate?.(8);
      }
    },
    end: ({ dx, vx }) => {
      const el = row.current!;
      const w = el.offsetWidth;
      const go = Math.abs(dx) > w * 0.4 || (Math.abs(vx) > 0.8 && Math.abs(dx) > 60);
      delete el.dataset.pulled;
      delete el.dataset.far;
      el.style.setProperty("--x", go ? `${dx > 0 ? w : -w}px` : "0px");
      if (go) void page.current.act.removeVideos([it]).finally(() => row.current?.style.setProperty("--x", "0px"));
    },
  });
  // 고르기는 패키지의 checked 대신 같은 단추에 표시만 더한다. checked는 행을 새로 만들어 긴 목록에서 시작이 늦다
  return (
    <ListItem
      ref={row}
      className="video"
      data-checked={checked || undefined}
      leading={
        <span className="pick-thumb">
          <Thumb src={it.thumbnail} duration={it.durationSec} off={it.unavailable} />
          {checked && (
            <span className="tick">
              <Icon n="check" />
            </span>
          )}
        </span>
      }
      label={<span className="row-title two">{it.title}</span>}
      description={
        <span className="row-sub">
          {it.unavailable ? "볼 수 없는 동영상" : [it.channelTitle, it.viewCount !== undefined && `조회수 ${formatCompact(it.viewCount)}회`].filter(Boolean).join(" · ")}
        </span>
      }
      actionProps={selecting ? { ...press, role: "checkbox", "aria-checked": checked } : press}
      onClick={onClick}
      trailing={!selecting && <IconButton n="more" label={`${it.title} 메뉴`} onClick={menu} />}
    />
  );
});

export function PlaylistScreen({ id, pane }: { id: string; pane?: boolean }) {
  const p = usePlaylistPage(id);
  const rows = useRows(p);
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
            <Button onClick={p.retry}>
              다시 시도
            </Button>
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
            <Button variant="primary" size="large" icon={<Icon n="play" />} disabled={!p.items.length} onClick={() => p.playAt(0)}>
              재생
            </Button>
            <Button size="large" icon={<Icon n="shuffle" />} disabled={!p.items.length} onClick={() => void p.act.playPlaylist(pl, true)}>
              셔플
            </Button>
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
        <VideoList onMove={!p.sel && p.canReorder ? p.move : undefined}>
          {p.items.map((it, i) => (
            <VideoRow key={it.id} it={it} i={i} {...rows} checked={!!p.sel?.has(it.id)} />
          ))}
        </VideoList>
      ) : (
        <Empty
          icon="queue"
          title="동영상이 없습니다"
          text="YouTube 링크를 붙여넣어 동영상을 추가해 보세요."
          action={
            pl && !p.readOnly ? (
              <Button onClick={() => void p.act.addByUrl(pl)}>
                URL로 추가
              </Button>
            ) : undefined
          }
        />
      )}
    </Screen>
  );
}
