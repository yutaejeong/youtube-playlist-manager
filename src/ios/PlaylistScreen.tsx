"use client";

import { Button } from "os-native-ui";
import { useRef, useState } from "react";
import { friendlyError } from "@/lib/backend/types";
import { formatTotalDuration, privacyLabel } from "@/lib/format";
import type { PlaylistItem } from "@/lib/types";
import { useDrag, useLongPress } from "@/mobile/gestures";
import { useNav } from "@/mobile/nav";
import { Thumb } from "@/mobile/Thumb";
import { usePlaylistPage } from "@/mobile/usePlaylistPage";
import { Icon } from "./icons";
import { Empty, Loading, Screen, type BarItem } from "./Screen";

type Page = ReturnType<typeof usePlaylistPage>;
const ACTIONS_W = 148;

function VideoRow({ it, i, p }: { it: PlaylistItem; i: number; p: Page }) {
  const box = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const editing = !!p.sel;
  const checked = !!p.sel?.has(it.id);
  const place = (x: number) => {
    front.current!.style.transform = x ? `translateX(${x}px)` : "";
    box.current!.style.setProperty("--w", `${-x}px`);
  };
  const shut = () => {
    setOpen(false);
    if (front.current) place(0);
  };
  const items = () =>
    p.act.videoMenu(it, {
      readOnly: p.readOnly,
      playlistTitle: p.playlist?.title,
      reorder: p.canReorder,
      count: p.items.length,
      play: () => p.playAt(i),
      select: () => p.startSelect(it.id),
    });
  const press = useLongPress(
    (el) => !editing && !open && p.act.menu(el, items(), { title: it.title, subtitle: it.channelTitle, thumb: it.thumbnail, preview: true }),
    () => (open ? shut() : editing ? p.toggle(it.id) : it.unavailable ? undefined : p.playAt(i)),
  );
  // 왼쪽으로 밀면 버튼이 나오고, 끝까지 밀면 바로 삭제
  useDrag(box, {
    axis: "x",
    enabled: !p.readOnly && !editing,
    begin: (_, { dx }) => {
      if (!open && dx > 0) return false;
      box.current!.dataset.moving = "";
      return true;
    },
    move: ({ dx }) => {
      const x = Math.min(0, dx + (open ? -ACTIONS_W : 0));
      place(x);
      box.current!.toggleAttribute("data-full", -x > box.current!.offsetWidth * 0.6);
    },
    end: ({ dx, vx }) => {
      const el = box.current!;
      delete el.dataset.moving;
      const x = dx + (open ? -ACTIONS_W : 0);
      if (-x > el.offsetWidth * 0.6) {
        place(-el.offsetWidth);
        void p.act.removeVideos([it]).finally(() => {
          box.current?.removeAttribute("data-full");
          shut();
        });
        return;
      }
      const show = vx < -0.3 || (vx < 0.3 && -x > ACTIONS_W / 2);
      setOpen(show);
      place(show ? -ACTIONS_W : 0);
    },
  });
  return (
    <div ref={box} className="swipe" data-row data-open-row={open || undefined}>
      <span className="swipe-actions" aria-hidden={!open}>
        <button
          tabIndex={open ? 0 : -1}
          onClick={() => {
            shut();
            void p.act.sendTo([it], "move");
          }}
        >
          <Icon n="folder" size={22} />
        </button>
        <button
          className="del"
          aria-label="삭제"
          tabIndex={open ? 0 : -1}
          onClick={() => {
            shut();
            void p.act.removeVideos([it]);
          }}
        >
          <Icon n="trash" size={22} />
        </button>
      </span>
      <div ref={front} className="row" role={editing ? "checkbox" : "button"} aria-checked={editing ? checked : undefined} tabIndex={0} {...press}>
        {editing && (
          <span className="check" data-on={checked || undefined}>
            <Icon n={checked ? "checked" : "circle"} size={26} />
          </span>
        )}
        <Thumb src={it.thumbnail} duration={it.durationSec} off={it.unavailable} />
        <span className="row-text">
          <span className="row-title two">{it.title}</span>
          <span className="row-sub">{it.unavailable ? "볼 수 없는 동영상" : it.channelTitle}</span>
        </span>
        {editing ? (
          p.canReorder && (
            <span className="handle" aria-label="순서 바꾸기" {...p.handle(i)} onClick={(e) => e.stopPropagation()}>
              <Icon n="drag" size={22} />
            </span>
          )
        ) : (
          <button
            className="more"
            data-nolong
            aria-label={`${it.title} 메뉴`}
            onClick={(e) => {
              e.stopPropagation();
              p.act.menu(e.currentTarget, items());
            }}
          >
            <Icon n="more" size={20} />
          </button>
        )}
      </div>
    </div>
  );
}

export function PlaylistScreen({ id, pane }: { id: string; pane?: boolean }) {
  const p = usePlaylistPage(id);
  const nav = useNav();
  const pl = p.playlist;
  const back = pane ? undefined : nav.pop;
  const n = p.selected.length;

  if (p.notFound || p.error)
    return (
      <Screen title="플레이리스트" large={false} onBack={back}>
        <Empty
          icon="warning"
          title="불러올 수 없음"
          text={p.error ? friendlyError(p.error) : "플레이리스트가 삭제되었거나 볼 수 있는 권한이 없습니다."}
          action={
            <Button onClick={p.retry}>
              다시 시도
            </Button>
          }
        />
      </Screen>
    );

  const trail: BarItem[] = p.sel
    ? [{ icon: "check", label: "완료", tint: true, onClick: p.endSelect }]
    : pl
      ? [
          ...(p.readOnly ? [] : [{ icon: "add" as const, label: "URL로 동영상 추가", onClick: () => void p.act.addByUrl(pl) }]),
          { icon: "more", label: "더보기", onClick: (el) => p.act.menu(el, p.toolsMenu()) },
        ]
      : [];

  return (
    <Screen
      title={p.sel ? (n ? `${n}개 선택됨` : "항목 선택") : pl?.title ?? ""}
      large={false}
      art={pl?.thumbnail}
      onBack={p.sel ? undefined : back}
      lead={p.sel ? [{ label: "모두 선택", text: true, onClick: p.selectAll }] : []}
      trail={trail}
      onRefresh={async () => p.retry()}
      toolbar={
        p.sel && (
          <div className="glass toolbar" role="toolbar" aria-label="선택한 항목">
            <button disabled={!n} onClick={() => void p.sendSelected("copy")}>
              <Icon n="folderAdd" />
              <span>추가</span>
            </button>
            {!p.readOnly && (
              <>
                <button disabled={!n} onClick={() => void p.sendSelected("move")}>
                  <Icon n="move" />
                  <span>이동</span>
                </button>
                <button disabled={!n} className="danger" onClick={() => void p.removeSelected()}>
                  <Icon n="trash" />
                  <span>삭제</span>
                </button>
              </>
            )}
          </div>
        )
      }
    >
      {pl && (
        <section className="hero">
          <Thumb src={pl.thumbnail} />
          <div>
            <h1>{pl.title}</h1>
            <p>
              {pl.special === "likes" ? "읽기 전용" : privacyLabel(pl.privacy)} · {pl.itemCount}개{p.totalSec ? ` · ${formatTotalDuration(p.totalSec)}` : ""}
            </p>
            {pl.description && <p>{pl.description}</p>}
            <div className="hero-actions">
              <Button tone="accent" size="large" icon={<Icon n="play" size={18} />} disabled={!p.items.length} onClick={() => p.playAt(0)}>
                재생
              </Button>
              <Button tone="accent" size="large" icon={<Icon n="shuffle" size={18} />} disabled={!p.items.length} onClick={() => void p.act.playPlaylist(pl, true)}>
                셔플
              </Button>
            </div>
          </div>
        </section>
      )}
      {p.loading ? (
        <Loading />
      ) : p.items.length ? (
        <>
          {p.items.length > 1 && (
            <div className="list-head">
              <button onClick={(e) => p.act.menu(e.currentTarget, p.act.sortMenu("videoSort"))}>
                정렬 <Icon n="sort" size={15} />
              </button>
              {!p.sel && <button onClick={() => p.startSelect()}>편집</button>}
            </div>
          )}
          <div className="list" data-editing={!!p.sel || undefined}>
            {p.items.map((it, i) => (
              <VideoRow key={it.id} it={it} i={i} p={p} />
            ))}
          </div>
        </>
      ) : (
        <Empty
          icon="queue"
          title="동영상 없음"
          text="YouTube 링크를 붙여넣어 동영상을 추가하세요."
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
