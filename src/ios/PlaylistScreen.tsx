"use client";

import { Button, ListItem } from "os-native-ui";
import { memo } from "react";
import { friendlyError } from "@/lib/backend/types";
import { formatTotalDuration, privacyLabel } from "@/lib/format";
import type { PlaylistItem } from "@/lib/types";
import { useLongPress } from "@/mobile/gestures";
import { useNav } from "@/mobile/nav";
import { Thumb } from "@/mobile/Thumb";
import { usePlaylistPage } from "@/mobile/usePlaylistPage";
import { useRows, VideoList, type VideoRowProps } from "@/mobile/VideoList";
import { Icon } from "./icons";
import { Empty, Loading, Screen, type BarItem } from "./Screen";


/** 긴 목록에서 고른 행만 다시 그리도록, 그리는 데 쓰는 값은 따로 받고 나머지는 누를 때 page에서 읽는다 */
const VideoRow = memo(function VideoRow({ it, i, page, selecting, checked, swipe }: VideoRowProps) {
  const items = () =>
    page.current.act.videoMenu(it, {
      readOnly: page.current.readOnly,
      playlistTitle: page.current.playlist?.title,
      reorder: page.current.canReorder,
      count: page.current.items.length,
      play: () => page.current.playAt(i),
      select: () => page.current.startSelect(it.id),
    });
  const { onClick, ...press } = useLongPress(
    (el) => !selecting && page.current.act.menu(el.closest("li"), items(), { title: it.title, subtitle: it.channelTitle, thumb: it.thumbnail, preview: true }),
    () => (selecting ? page.current.toggle(it.id) : it.unavailable ? undefined : page.current.playAt(i)),
  );
  // 고르기는 패키지의 checked 대신 같은 단추에 표시만 더한다. checked는 행을 새로 만들어 긴 목록에서 시작이 늦다
  return (
    <ListItem
      className="video"
      leading={
        <>
          {selecting && (
            <span className="check" data-on={checked || undefined}>
              <Icon n={checked ? "checked" : "circle"} size={26} />
            </span>
          )}
          <Thumb src={it.thumbnail} duration={it.durationSec} off={it.unavailable} />
        </>
      }
      label={<span className="row-title two">{it.title}</span>}
      description={<span className="row-sub">{it.unavailable ? "볼 수 없는 동영상" : it.channelTitle}</span>}
      actionProps={selecting ? { ...press, role: "checkbox", "aria-checked": checked } : press}
      onClick={onClick}
      // 왼쪽으로 밀면 버튼이 나오고, 끝까지 밀면 바로 삭제
      swipe={
        !swipe
          ? undefined
          : {
              end: {
                actions: [
                  { label: "삭제", icon: <Icon n="trash" size={22} />, tone: "danger", onSelect: () => void page.current.act.removeVideos([it]) },
                  { label: "이동", icon: <Icon n="folder" size={22} />, tone: "accent", onSelect: () => void page.current.act.sendTo([it], "move") },
                ],
              },
            }
      }
      trailing={
        !selecting && (
          <button className="more" aria-label={`${it.title} 메뉴`} onClick={(e) => page.current.act.menu(e.currentTarget, items())}>
            <Icon n="more" size={20} />
          </button>
        )
      }
    />
  );
});

export function PlaylistScreen({ id, pane }: { id: string; pane?: boolean }) {
  const p = usePlaylistPage(id);
  const rows = useRows(p);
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
          <VideoList onMove={p.sel && p.canReorder ? p.move : undefined}>
            {p.items.map((it, i) => (
              <VideoRow key={it.id} it={it} i={i} {...rows} checked={!!p.sel?.has(it.id)} />
            ))}
          </VideoList>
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
