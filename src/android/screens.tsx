"use client";

import { useAtom, useAtomValue } from "jotai";
import { useEffect, useRef, useState } from "react";
import { useInstall } from "@/hooks/install";
import { GOOGLE_CLIENT_ID } from "@/lib/auth";
import { friendlyError } from "@/lib/backend/types";
import { formatDateShort, formatNumber, privacyLabel } from "@/lib/format";
import type { Playlist } from "@/lib/types";
import { useActions } from "@/mobile/actions";
import { useLibrary, useQuota, useSearch } from "@/mobile/data";
import { useLongPress } from "@/mobile/gestures";
import { GoogleG } from "@/mobile/GoogleG";
import { navAtom, useNav } from "@/mobile/nav";
import { Thumb } from "@/mobile/Thumb";
import { sessionAtom, settingsAtom, type Mode } from "@/store/atoms";
import { Icon } from "./icons";
import { Empty, IconButton, Loading, Screen } from "./Screen";

function PlaylistRow({ p, onOpen, active }: { p: Playlist; onOpen: () => void; active?: boolean }) {
  const act = useActions();
  const menu = () => act.menu(null, act.playlistMenu(p), { title: p.title, subtitle: `동영상 ${p.itemCount}개`, thumb: p.thumbnail });
  const press = useLongPress(menu, onOpen);
  return (
    <div className="row r" role="button" tabIndex={0} data-active={active || undefined} {...press} onKeyDown={(e) => e.key === "Enter" && onOpen()}>
      <span className="folder">
        <Thumb src={p.thumbnail} />
        <b>
          <Icon n={p.special === "likes" ? "heart" : "queue"} size={14} />
          {p.itemCount}
        </b>
      </span>
      <span className="row-text">
        <span className="row-title">{p.title}</span>
        <span className="row-sub">{p.special === "likes" ? "자동 재생목록" : `${privacyLabel(p.privacy)} · ${formatDateShort(p.publishedAt)}`}</span>
      </span>
      <span data-nolong onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
        <IconButton n="more" label={`${p.title} 메뉴`} onClick={menu} />
      </span>
    </div>
  );
}

function Tile({ p }: { p: Playlist }) {
  const act = useActions();
  const nav = useNav();
  const press = useLongPress(
    () => act.menu(null, act.playlistMenu(p), { title: p.title, subtitle: `동영상 ${p.itemCount}개`, thumb: p.thumbnail }),
    () => nav.push({ kind: "playlist", id: p.id }),
  );
  return (
    <button className="tile r" {...press}>
      <Thumb src={p.thumbnail} />
      <span>{p.title}</span>
    </button>
  );
}

function QuotaCard() {
  const q = useQuota();
  return (
    <div className="card quota">
      <Icon n="quota" />
      <div>
        <h3>오늘의 API 할당량</h3>
        <p>
          {formatNumber(q.used)} / {formatNumber(q.total)} 사용
        </p>
        <span className="meter" role="progressbar" aria-valuenow={Math.round(q.ratio * 100)} aria-label="API 할당량 사용률">
          <i style={{ width: `${Math.max(2, q.ratio * 100)}%` }} data-hot={q.ratio > 0.9 || undefined} />
        </span>
      </div>
    </div>
  );
}

export function HomeScreen() {
  const lib = useLibrary();
  const act = useActions();
  const nav = useNav();
  const tiles = lib.pinned.length ? lib.pinned : lib.playlists.slice(0, 6);
  return (
    <Screen
      title="홈"
      large
      onRefresh={lib.refetch}
      actions={<IconButton n="add" label="새 플레이리스트" onClick={() => void act.newPlaylist()} />}
    >
      {lib.loading ? (
        <Loading />
      ) : lib.error ? (
        <LoadError error={lib.error} retry={() => void lib.refetch()} />
      ) : (
        <>
          <h2 className="section">{lib.pinned.length ? "즐겨찾기" : "빠른 실행"}</h2>
          <div className="tiles">
            {tiles.map((p) => (
              <Tile key={p.id} p={p} />
            ))}
            {lib.likes && <Tile p={lib.likes} />}
          </div>
          {lib.recentVideos.length > 0 && (
            <>
              <h2 className="section">다시 재생</h2>
              <div className="carousel">
                {lib.recentVideos.slice(0, 12).map((v) => (
                  <button key={v.videoId} className="card-v r" onClick={() => act.play([{ videoId: v.videoId!, title: v.title, channelTitle: "", thumbnail: v.thumbnail }])}>
                    <Thumb src={v.thumbnail} />
                    <span>{v.title}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <h2 className="section">관리</h2>
          <QuotaCard />
          <button className="card link r" onClick={() => nav.push({ kind: "recycle" })}>
            <Icon n="trash" />
            <div>
              <h3>휴지통</h3>
              <p>{lib.bin.length ? `복원할 수 있는 항목 ${lib.bin.length}개` : "비어 있음"}</p>
            </div>
            <Icon n="chevron" />
          </button>
        </>
      )}
    </Screen>
  );
}

function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Empty
      icon="warning"
      title="불러오지 못했습니다"
      text={friendlyError(error)}
      action={
        <button className="btn tonal r" onClick={retry}>
          다시 시도
        </button>
      }
    />
  );
}

export function LibraryScreen() {
  const lib = useLibrary();
  const act = useActions();
  const nav = useNav();
  const { stacks } = useAtomValue(navAtom);
  const split = typeof window !== "undefined" && window.innerWidth >= 840 && window.innerHeight >= 480;
  const top = stacks.library[0];
  const open = (id: string) => (split ? nav.show("library", { kind: "playlist", id }) : nav.push({ kind: "playlist", id }));
  return (
    <Screen
      title="플레이리스트"
      large
      onRefresh={lib.refetch}
      actions={
        <>
          <IconButton n="sort" label="정렬" onClick={(e) => act.menu(e.currentTarget, act.sortMenu("playlistSort"))} />
          <IconButton n="trash" label="휴지통" onClick={() => (split ? nav.show("library", { kind: "recycle" }) : nav.push({ kind: "recycle" }))} />
        </>
      }
      fab={
        <button className="fab ext float r" onClick={() => void act.newPlaylist()}>
          <Icon n="add" />
          <span>새 플레이리스트</span>
        </button>
      }
    >
      {lib.loading ? (
        <Loading />
      ) : lib.error ? (
        <LoadError error={lib.error} retry={() => void lib.refetch()} />
      ) : (
        <>
          {lib.likes && <PlaylistRow p={lib.likes} active={split && top?.kind === "playlist" && top.id === lib.likes.id} onOpen={() => open(lib.likes!.id)} />}
          {lib.playlists.map((p) => (
            <PlaylistRow key={p.id} p={p} active={split && top?.kind === "playlist" && top.id === p.id} onOpen={() => open(p.id)} />
          ))}
          {!lib.playlists.length && <Empty icon="library" title="플레이리스트가 없습니다" text="아래 버튼으로 첫 플레이리스트를 만들어 보세요." />}
          <div className="fab-space" />
        </>
      )}
    </Screen>
  );
}

export function SearchScreen({ active }: { active: boolean }) {
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const r = useSearch(q);
  const act = useActions();
  const nav = useNav();
  useEffect(() => {
    if (active && !q) input.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  const none = q.trim() && !r.loading && !r.playlists.length && !r.videos.length;
  return (
    <Screen
      title="검색"
      bar={
        <header className="bar search-bar">
          <label className="search">
            <Icon n="search" />
            <input
              ref={input}
              type="search"
              enterKeyHint="search"
              placeholder="동영상, 채널, 플레이리스트 검색"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            />
            {q && <IconButton n="close" label="지우기" onClick={() => setQ("")} />}
          </label>
        </header>
      }
    >
      {r.loading && <span className="linear" role="progressbar" aria-label="검색 중" />}
      {!q.trim() && <Empty icon="search" title="모든 플레이리스트에서 찾기" text="제목이나 채널 이름을 입력하세요." />}
      {none && <Empty icon="search" title="결과가 없습니다" text={`'${q.trim()}'에 맞는 항목을 찾지 못했습니다.`} />}
      {r.playlists.length > 0 && <h2 className="section">플레이리스트</h2>}
      {r.playlists.map((p) => (
        <PlaylistRow key={p.id} p={p} onOpen={() => nav.push({ kind: "playlist", id: p.id })} />
      ))}
      {r.videos.length > 0 && <h2 className="section">동영상 {r.videos.length}개</h2>}
      {r.videos.slice(0, 200).map((v, i) => (
        <div key={v.id} className="row r" role="button" tabIndex={0} onClick={() => act.play(r.videos, i, "검색 결과")}>
          <Thumb src={v.thumbnail} duration={v.durationSec} off={v.unavailable} />
          <span className="row-text">
            <span className="row-title">{v.title}</span>
            <span className="row-sub">{v.playlistTitle}</span>
          </span>
          <span onClick={(e) => e.stopPropagation()}>
            <IconButton
              n="more"
              label={`${v.title} 메뉴`}
              onClick={() =>
                act.menu(null, act.videoMenu(v, { playlistTitle: v.playlistTitle, play: () => act.play(r.videos, i, "검색 결과") }), {
                  title: v.title,
                  subtitle: v.channelTitle,
                  thumb: v.thumbnail,
                })
              }
            />
          </span>
        </div>
      ))}
    </Screen>
  );
}

export function RecycleScreen() {
  const { bin } = useLibrary();
  const act = useActions();
  const nav = useNav();
  return (
    <Screen
      title="휴지통"
      large
      onBack={nav.pop}
      actions={
        bin.length > 0 && (
          <button className="btn text r" onClick={() => void act.emptyBin(bin.length)}>
            비우기
          </button>
        )
      }
    >
      {!bin.length && <Empty icon="trash" title="휴지통이 비어 있습니다" text="삭제한 동영상과 플레이리스트가 여기에 보관됩니다." />}
      {bin.map((b) => (
        <div key={b.id} className="row">
          <Thumb src={b.kind === "video" ? b.item.thumbnail : b.playlist.thumbnail} off={b.kind === "video" && b.item.unavailable} />
          <span className="row-text">
            <span className="row-title">{b.kind === "video" ? b.item.title : b.playlist.title}</span>
            <span className="row-sub">
              {b.kind === "video" ? b.fromTitle : `플레이리스트 · 동영상 ${b.items.length}개`} · {formatDateShort(b.deletedAt)}
            </span>
          </span>
          <IconButton n="restore" label="복원" onClick={() => act.restore([b])} />
        </div>
      ))}
    </Screen>
  );
}

function Switch({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="set r">
      <span className="row-text">
        <span>{label}</span>
        <small>{desc}</small>
      </span>
      <input type="checkbox" role="switch" className="switch" checked={value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function SettingsScreen({ onSignOut }: { onSignOut: () => void }) {
  const [settings, set] = useAtom(settingsAtom);
  const session = useAtomValue(sessionAtom);
  const act = useActions();
  const install = useInstall();
  return (
    <Screen title="설정" large>
      <div className="group">
        <div className="set">
          <span className="avatar">{session?.user.avatar ? <Thumb src={session.user.avatar} /> : <Icon n="user" size={40} />}</span>
          <span className="row-text">
            <span>{session?.user.name}</span>
            <small>{session?.mode === "demo" ? "데모 모드" : "Google 계정으로 로그인됨"}</small>
          </span>
        </div>
        <button className="set r" onClick={onSignOut}>
          <Icon n="logout" />
          <span className="row-text">로그아웃</span>
        </button>
      </div>
      <h2 className="section">화면</h2>
      <div className="group">
        <div className="set col">
          <span>테마</span>
          <div className="segments" role="radiogroup" aria-label="테마">
            {(["system", "light", "dark"] as const).map((t) => (
              <button key={t} role="radio" aria-checked={settings.theme === t} className="r" onClick={() => set({ theme: t })}>
                {settings.theme === t && <Icon n="check" size={18} />}
                {t === "system" ? "시스템" : t === "light" ? "밝게" : "어둡게"}
              </button>
            ))}
          </div>
        </div>
      </div>
      <h2 className="section">동작</h2>
      <div className="group">
        <Switch label="삭제하기 전에 확인" desc="동영상을 휴지통으로 옮기기 전에 묻습니다" value={settings.confirmDelete} onChange={(v) => set({ confirmDelete: v })} />
        {install.available && (
          <button className="set r" onClick={() => void install.install()}>
            <Icon n="install" />
            <span className="row-text">
              <span>앱 설치</span>
              <small>홈 화면에 추가해 앱처럼 사용합니다</small>
            </span>
          </button>
        )}
        {session?.mode === "demo" && (
          <button className="set r" onClick={() => void act.resetDemo()}>
            <Icon n="demo" />
            <span className="row-text">
              <span>데모 데이터 초기화</span>
              <small>샘플 플레이리스트를 처음 상태로 되돌립니다</small>
            </span>
          </button>
        )}
      </div>
      <h2 className="section">YouTube API</h2>
      <QuotaCard />
      <p className="foot">YouTube 탐색기 · YouTube 또는 Google과 관련 없는 개인 프로젝트입니다.</p>
    </Screen>
  );
}

export function SignInScreen({ busy, error, signIn }: { busy: boolean; error: string | null; signIn: (m: Mode) => void }) {
  return (
    <div className="signin">
      <div className="signin-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/app-tile.svg" alt="" width={96} height={96} />
        <h1>YouTube 탐색기</h1>
        <p>플레이리스트를 한곳에서 정리하고, 옮기고, 되돌리세요.</p>
      </div>
      <div className="signin-actions">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn filled big r" disabled={busy || !GOOGLE_CLIENT_ID} onClick={() => signIn("google")}>
          {busy ? <span className="spin" /> : <GoogleG />}
          Google 계정으로 로그인
        </button>
        <button className="btn tonal big r" disabled={busy} onClick={() => signIn("demo")}>
          로그인 없이 둘러보기
        </button>
        <small>YouTube 계정 관리 권한을 요청합니다. 로그인 정보는 이 기기에만 저장되고 서버로 보내지 않습니다.</small>
      </div>
    </div>
  );
}
