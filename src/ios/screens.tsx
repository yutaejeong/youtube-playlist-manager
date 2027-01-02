"use client";

import { useAtom, useAtomValue, useStore } from "jotai";
import { Button, List, ListItem, Progress } from "os-native-ui";
import { useRef, type ComponentType, type ReactNode, type RefObject } from "react";
import { SwitchItem } from "@/components/Native";
import { useInstall } from "@/hooks/install";
import { GOOGLE_CLIENT_ID } from "@/lib/auth";
import { friendlyError } from "@/lib/backend/types";
import { formatDateShort, formatNumber, privacyLabel } from "@/lib/format";
import type { Playlist } from "@/lib/types";
import { useActions } from "@/mobile/actions";
import { useLibrary, useQuota, useSearch } from "@/mobile/data";
import { useLongPress } from "@/mobile/gestures";
import { GoogleG } from "@/mobile/GoogleG";
import type { IconName } from "@/mobile/iconNames";
import { ask } from "@/mobile/layers";
import { navAtom, useNav } from "@/mobile/nav";
import { Thumb } from "@/mobile/Thumb";
import { sessionAtom, settingsAtom, type Mode } from "@/store/atoms";
import { Icon } from "./icons";
import { Empty, Loading, Screen } from "./Screen";
import { isSplit, layoutAtom, queryAtom } from "./state";

function usePlaylistPress(p: Playlist, onOpen: () => void) {
  const act = useActions();
  return useLongPress(
    (el) => act.menu(el, act.playlistMenu(p), { title: p.title, subtitle: `동영상 ${p.itemCount}개`, thumb: p.thumbnail, preview: true }),
    onOpen,
  );
}

function PlaylistRow({ p, onOpen, active }: { p: Playlist; onOpen: () => void; active?: boolean }) {
  const press = usePlaylistPress(p, onOpen);
  return (
    <button className="row" data-active={active || undefined} {...press}>
      <Thumb src={p.thumbnail} />
      <span className="row-text">
        <span className="row-title">{p.title}</span>
        <span className="row-sub">
          {p.special === "likes" ? <Icon n="heart" size={12} /> : p.privacy === "private" && <Icon n="lock" size={11} />}
          동영상 {p.itemCount}개{p.privacy !== "private" && ` · ${privacyLabel(p.privacy)}`}
        </span>
      </span>
      <Icon n="chevron" size={15} className="chev" />
    </button>
  );
}

function Card({ p }: { p: Playlist }) {
  const nav = useNav();
  const press = usePlaylistPress(p, () => nav.push({ kind: "playlist", id: p.id }));
  return (
    <button className="card" {...press}>
      <Thumb src={p.thumbnail} />
      <span>{p.title}</span>
      <small>동영상 {p.itemCount}개</small>
    </button>
  );
}

function Quota() {
  const q = useQuota();
  return (
    <ListItem
      className="quota"
      label={
        <span className="cell-line">
          <span>오늘의 API 할당량</span>
          <small>
            {formatNumber(q.used)} / {formatNumber(q.total)}
          </small>
        </span>
      }
      description={<Progress aria-label="API 할당량 사용률" max={1} value={q.ratio} />}
    />
  );
}

function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Empty
      icon="warning"
      title="불러올 수 없음"
      text={friendlyError(error)}
      action={
        <Button onClick={retry}>
          다시 시도
        </Button>
      }
    />
  );
}

export function HomeScreen() {
  const lib = useLibrary();
  const act = useActions();
  const nav = useNav();
  const cards = lib.pinned.length ? lib.pinned : lib.playlists.slice(0, 8);
  return (
    <Screen title="홈" onRefresh={lib.refetch} trail={[{ icon: "add", label: "새 플레이리스트", onClick: () => void act.newPlaylist() }]}>
      {lib.loading ? (
        <Loading />
      ) : lib.error ? (
        <LoadError error={lib.error} retry={() => void lib.refetch()} />
      ) : (
        <>
          <h2 className="section">{lib.pinned.length ? "즐겨찾기" : "플레이리스트"}</h2>
          {/* 나중에 온 카드가 앞에 끼면 스냅 위치가 밀리므로 새로 그린다 */}
          <div key={lib.likes ? "likes" : ""} className="shelf" data-hscroll>
            {lib.likes && <Card p={lib.likes} />}
            {cards.map((p) => (
              <Card key={p.id} p={p} />
            ))}
          </div>
          {lib.recentVideos.length > 0 && (
            <>
              <h2 className="section">최근 재생</h2>
              <div className="shelf small" data-hscroll>
                {lib.recentVideos.slice(0, 12).map((v) => (
                  <button key={v.videoId} className="card" onClick={() => act.play([{ videoId: v.videoId!, title: v.title, channelTitle: "", thumbnail: v.thumbnail }])}>
                    <Thumb src={v.thumbnail} />
                    <span>{v.title}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <h2 className="section">관리</h2>
          <List variant="secondary">
            <Quota />
            <ListItem leading={<IconTile n="trash" c="#8e8e93" />} label="휴지통" value={lib.bin.length || undefined} navigates onClick={() => nav.push({ kind: "recycle" })} />
          </List>
        </>
      )}
    </Screen>
  );
}

export function LibraryScreen() {
  const lib = useLibrary();
  const act = useActions();
  const nav = useNav();
  const split = isSplit(useAtomValue(layoutAtom));
  const top = useAtomValue(navAtom).stacks.library[0];
  const open = (id: string) => (split ? nav.show("library", { kind: "playlist", id }) : nav.push({ kind: "playlist", id }));
  const list = [...(lib.likes ? [lib.likes] : []), ...lib.playlists];
  return (
    <Screen
      title="보관함"
      onRefresh={lib.refetch}
      trail={[
        { icon: "sort", label: "정렬", onClick: (el) => act.menu(el, act.sortMenu("playlistSort")) },
        { icon: "add", label: "새 플레이리스트", onClick: () => void act.newPlaylist() },
      ]}
    >
      {lib.loading ? (
        <Loading />
      ) : lib.error ? (
        <LoadError error={lib.error} retry={() => void lib.refetch()} />
      ) : (
        <>
          <div className="list playlists">
            {list.map((p) => (
              <PlaylistRow key={p.id} p={p} active={split && top?.kind === "playlist" && top.id === p.id} onOpen={() => open(p.id)} />
            ))}
          </div>
          {!lib.playlists.length && <Empty icon="library" title="플레이리스트 없음" text="오른쪽 위 추가 버튼으로 만들어 보세요." />}
          <List variant="secondary">
            <ListItem leading={<IconTile n="trash" c="#8e8e93" />} label="휴지통" value={lib.bin.length || undefined} navigates onClick={() => (split ? nav.show("library", { kind: "recycle" }) : nav.push({ kind: "recycle" }))} />
          </List>
        </>
      )}
    </Screen>
  );
}

export function SearchScreen({ field, Field }: { field: boolean; Field: ComponentType<{ inputRef: RefObject<HTMLInputElement> }> }) {
  const q = useAtomValue(queryAtom);
  const input = useRef<HTMLInputElement>(null);
  const r = useSearch(q);
  const act = useActions();
  const nav = useNav();
  const none = q.trim() && !r.loading && !r.playlists.length && !r.videos.length;
  return (
    <Screen title="검색">
      {field && (
        <div className="inline-search">
          <Field inputRef={input} />
        </div>
      )}
      {!q.trim() && <Empty icon="search" title="모든 플레이리스트에서 찾기" text="제목이나 채널 이름을 입력하세요." />}
      {r.loading && <Loading />}
      {none && <Empty icon="search" title={`'${q.trim()}' 결과 없음`} text="철자를 확인하거나 다른 단어로 검색해 보세요." />}
      {r.playlists.length > 0 && <h2 className="section">플레이리스트</h2>}
      <div className="list">
        {r.playlists.map((p) => (
          <PlaylistRow key={p.id} p={p} onOpen={() => nav.push({ kind: "playlist", id: p.id })} />
        ))}
      </div>
      {r.videos.length > 0 && <h2 className="section">동영상</h2>}
      <div className="list">
        {r.videos.slice(0, 200).map((v, i) => (
          <div key={v.id} className="row" role="button" tabIndex={0} onClick={() => act.play(r.videos, i, "검색 결과")}>
            <Thumb src={v.thumbnail} duration={v.durationSec} off={v.unavailable} />
            <span className="row-text">
              <span className="row-title two">{v.title}</span>
              <span className="row-sub">{v.playlistTitle}</span>
            </span>
            <button
              className="more"
              aria-label={`${v.title} 메뉴`}
              onClick={(e) => {
                e.stopPropagation();
                act.menu(e.currentTarget, act.videoMenu(v, { playlistTitle: v.playlistTitle, play: () => act.play(r.videos, i, "검색 결과") }));
              }}
            >
              <Icon n="more" size={20} />
            </button>
          </div>
        ))}
      </div>
    </Screen>
  );
}

export function RecycleScreen({ pane }: { pane?: boolean }) {
  const { bin } = useLibrary();
  const act = useActions();
  const nav = useNav();
  return (
    <Screen
      title="휴지통"
      onBack={pane ? undefined : nav.pop}
      trail={bin.length ? [{ label: "비우기", text: true, onClick: () => void act.emptyBin(bin.length) }] : []}
    >
      {!bin.length && <Empty icon="trash" title="휴지통이 비어 있음" text="삭제한 동영상과 플레이리스트가 여기에 보관됩니다." />}
      <div className="list">
        {bin.map((b) => (
          <div key={b.id} className="row">
            <Thumb src={b.kind === "video" ? b.item.thumbnail : b.playlist.thumbnail} off={b.kind === "video" && b.item.unavailable} />
            <span className="row-text">
              <span className="row-title">{b.kind === "video" ? b.item.title : b.playlist.title}</span>
              <span className="row-sub">
                {b.kind === "video" ? b.fromTitle : `플레이리스트 · ${b.items.length}개`} · {formatDateShort(b.deletedAt)}
              </span>
            </span>
            <Button size="small" onClick={() => act.restore([b])}>
              복원
            </Button>
          </div>
        ))}
      </div>
    </Screen>
  );
}

function IconTile({ n, c }: { n: IconName; c: string }) {
  return (
    <span className="tile" style={{ background: c }}>
      <Icon n={n} size={18} />
    </span>
  );
}

const THEMES = { system: "자동", light: "라이트", dark: "다크" } as const;

export function SettingsScreen({ onSignOut }: { onSignOut: () => void }) {
  const store = useStore();
  const [settings, set] = useAtom(settingsAtom);
  const session = useAtomValue(sessionAtom);
  const act = useActions();
  const install = useInstall();
  return (
    <Screen title="설정">
      <List variant="secondary">
        <ListItem
          className="account"
          leading={session?.user.avatar ? <Thumb src={session.user.avatar} className="avatar" /> : <span><Icon n="user" size={52} /></span>}
          label={session?.user.name}
          description={session?.mode === "demo" ? "데모 모드" : "Google 계정으로 로그인됨"}
        />
      </List>
      <List variant="secondary">
        <ListItem
          leading={<IconTile n="theme" c="#5856d6" />}
          label="화면 모드"
          value={
            <span className="value">
              {THEMES[settings.theme]} <Icon n="sort" size={13} />
            </span>
          }
          onClick={(e) =>
            act.menu(
              e.currentTarget.lastElementChild,
              (Object.keys(THEMES) as (keyof typeof THEMES)[]).map((t) => ({ label: THEMES[t], checked: settings.theme === t, run: () => set({ theme: t }) })),
            )
          }
        />
        <SwitchItem leading={<IconTile n="trash" c="#ff3b30" />} label="삭제 전 확인" value={settings.confirmDelete} onChange={(v) => set({ confirmDelete: v })} />
      </List>
      <List variant="secondary" description="YouTube Data API는 태평양 시간 자정에 초기화됩니다.">
        <Quota />
      </List>
      {(install.available || session?.mode === "demo") && (
        <List variant="secondary">
          {install.available && <ListItem leading={<IconTile n="install" c="#007aff" />} label="홈 화면에 추가" navigates onClick={() => void ask(store, { type: "install" })} />}
          {session?.mode === "demo" && <ListItem leading={<IconTile n="restore" c="#ff9500" />} label="데모 데이터 초기화" onClick={() => void act.resetDemo()} />}
        </List>
      )}
      <List variant="secondary" description="YouTube 탐색기는 YouTube 또는 Google과 관련 없는 개인 프로젝트입니다.">
        <ListItem className="center" tone="danger" label="로그아웃" onClick={onSignOut} />
      </List>
    </Screen>
  );
}

export function SignInScreen({ busy, error, signIn }: { busy: boolean; error: string | null; signIn: (m: Mode) => void }) {
  const points: [IconName, string, string][] = [
    ["library", "한곳에서 정리", "순서를 바꾸고, 여러 동영상을 한 번에 옮깁니다."],
    ["restore", "안심하고 삭제", "휴지통에서 원래 자리로 되돌릴 수 있습니다."],
    ["shield", "내 기기에만 저장", "로그인 정보를 서버에 저장하지 않습니다."],
  ];
  return (
    <div className="signin">
      <div className="signin-body">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/app-tile.svg" alt="" width={84} height={84} />
        <h1>YouTube 탐색기</h1>
        {points.map(([n, t, d]) => (
          <div key={t} className="point">
            <Icon n={n} size={32} />
            <p>
              <b>{t}</b>
              {d}
            </p>
          </div>
        ))}
      </div>
      <div className="signin-actions">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <Button variant="primary" size="large" icon={<GoogleG />} loading={busy} disabled={!GOOGLE_CLIENT_ID} onClick={() => signIn("google")}>
          Google 계정으로 로그인
        </Button>
        <Button size="large" disabled={busy} onClick={() => signIn("demo")}>
          로그인 없이 둘러보기
        </Button>
        <a href="/privacy" style={{ textAlign: "center", fontSize: 13, color: "var(--label-2)", textDecoration: "underline" }}>
          개인정보처리방침
        </a>
      </div>
    </div>
  );
}
