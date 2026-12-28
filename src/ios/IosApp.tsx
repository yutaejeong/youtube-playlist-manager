"use client";

import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { usePwaSetup } from "@/hooks/install";
import { useDarkMode } from "@/hooks/theme";
import { useSession } from "@/hooks/useSession";
import { setThemeColor } from "@/lib/platform";
import { useActions } from "@/mobile/actions";
import { useLibrary } from "@/mobile/data";
import { useDrag } from "@/mobile/gestures";
import { ask } from "@/mobile/layers";
import { navAtom, useNav, type RouteEntry, type Tab } from "@/mobile/nav";
import { popControl, StackView } from "@/mobile/StackView";
import { useViewport } from "@/mobile/viewport";
import { playerAtom } from "@/store/atoms";
import { Icon } from "./icons";
import { Layers, Toasts } from "./Layers";
import { Player } from "./Player";
import { PlaylistScreen } from "./PlaylistScreen";
import { HomeScreen, LibraryScreen, RecycleScreen, SearchScreen, SettingsScreen, SignInScreen } from "./screens";
import { barsMinAtom, isSplit, layoutAtom, pickLayout, queryAtom } from "./state";

const TABS = [
  ["home", "홈"],
  ["library", "보관함"],
  ["settings", "설정"],
] as const;
const ALL: Tab[] = ["home", "library", "search", "settings"];

/** 화면 어디서든 오른쪽으로 밀어 뒤로. 손가락을 따라 두 화면이 함께 움직인다 */
function useSwipeBack(ref: RefObject<HTMLDivElement>, canPop: boolean) {
  const nav = useNav();
  const cur = useRef<{ top: HTMLElement; under: HTMLElement; w: number } | null>(null);
  useDrag(ref, {
    axis: "x",
    enabled: canPop,
    // 가장자리에서 시작하면 사파리의 뒤로 가기 손짓과 겹치지 않게 먼저 가져온다
    claim: (e) => e.touches[0].clientX < 14,
    begin: (e, { dx }) => {
      if (dx < 0) return false;
      const t = e.target as HTMLElement;
      if (e.touches[0].clientX - dx > 32 && t.closest("[data-hscroll], input, textarea, [data-open-row]")) return false;
      const pages = ref.current!.querySelectorAll<HTMLElement>(":scope > .stack > .page:not([data-state=exit])");
      const top = pages[pages.length - 1];
      const under = pages[pages.length - 2];
      if (!top || !under) return false;
      cur.current = { top, under, w: top.offsetWidth };
      top.style.transition = under.style.transition = "none";
      under.style.visibility = "visible";
      return true;
    },
    move: ({ dx }) => {
      const { top, under, w } = cur.current!;
      const x = Math.max(0, dx);
      top.style.transform = `translateX(${x}px)`;
      under.style.transform = `translateX(${-30 * (1 - x / w)}%)`;
    },
    end: ({ dx, vx }) => {
      const { top, under, w } = cur.current!;
      const go = dx > w * 0.4 || (vx > 0.35 && dx > 20);
      top.style.transition = under.style.transition = "transform .32s cubic-bezier(.2,.8,.2,1)";
      top.style.transform = go ? "translateX(100%)" : "none";
      under.style.transform = go ? "none" : "translateX(-30%)";
      setTimeout(() => {
        if (go) {
          popControl.skipExit = true;
          flushSync(nav.pop);
        }
        for (const el of [top, under]) el.style.transition = el.style.transform = el.style.visibility = "";
      }, 300);
    },
  });
}

function Stack({ tab, root, placeholder }: { tab: Tab; root: React.ReactNode; placeholder?: boolean }) {
  const { stacks } = useAtomValue(navAtom);
  const ref = useRef<HTMLDivElement>(null);
  const entries = stacks[tab];
  useSwipeBack(ref, entries.length > (placeholder ? 1 : 0));
  const render = (r: RouteEntry) =>
    r.kind === "playlist" ? <PlaylistScreen id={r.id} pane={placeholder && entries[0]?.key === r.key} /> : <RecycleScreen pane={placeholder && entries[0]?.key === r.key} />;
  return (
    <div ref={ref} className="pane">
      <StackView entries={entries} root={root} render={render} exitMs={420} />
    </div>
  );
}

function SearchField({ inputRef, onBlurEmpty }: { inputRef: RefObject<HTMLInputElement>; onBlurEmpty?: () => void }) {
  const [q, setQ] = useAtom(queryAtom);
  return (
    <label className="searchfield">
      <Icon n="search" size={20} />
      <input
        ref={inputRef}
        type="search"
        enterKeyHint="search"
        autoCorrect="off"
        placeholder="동영상, 채널, 플레이리스트"
        aria-label="검색"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onBlur={() => !q && onBlurEmpty?.()}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      {q && (
        <button
          type="button"
          aria-label="지우기"
          onClick={() => {
            setQ("");
            inputRef.current?.focus();
          }}
        >
          <Icon n="clear" size={18} />
        </button>
      )}
    </label>
  );
}

/** Liquid Glass 탭 바. 검색을 누르면 탭이 한 점으로 모이고 검색창이 펼쳐진다 */
function TabBar({ side }: { side: boolean }) {
  const { tab } = useAtomValue(navAtom);
  const nav = useNav();
  const [min, setMin] = useAtom(barsMinAtom);
  const input = useRef<HTMLInputElement>(null);
  const [last, setLast] = useState<Tab>("home");
  if (tab !== "search" && last !== tab) setLast(tab);
  const searching = tab === "search";
  const shown = searching ? last : tab;
  const collapsed = !side && (searching || min);
  const index = TABS.findIndex(([id]) => id === shown);
  return (
    <nav className="tabbar" data-search={(searching && !side) || undefined} data-min={collapsed || undefined} aria-label="탭 바">
      <div className="glass tabs" style={{ "--i": index } as React.CSSProperties} data-off={(searching && side) || undefined}>
        {TABS.map(([id, label]) => (
          <button
            key={id}
            aria-label={label}
            aria-current={tab === id ? "page" : undefined}
            data-shown={shown === id || undefined}
            onClick={() => {
              if (min && !searching) return setMin(false);
              nav.tab(id);
            }}
          >
            <Icon n={id} size={25} />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="glass search-pill">
        {searching && !side ? (
          <SearchField inputRef={input} />
        ) : (
          <button
            aria-label="검색"
            aria-current={searching ? "page" : undefined}
            onClick={() => {
              flushSync(() => nav.tab("search"));
              // 손짓 안에서 바로 초점을 줘야 iOS가 키보드를 올린다
              input.current?.focus({ preventScroll: true });
            }}
          >
            <Icon n="search" size={23} />
          </button>
        )}
      </div>
    </nav>
  );
}

function Sidebar() {
  const { tab, stacks } = useAtomValue(navAtom);
  const nav = useNav();
  const act = useActions();
  const { playlists, likes } = useLibrary();
  const input = useRef<HTMLInputElement>(null);
  const top = stacks.library[0];
  const at = (id: string) => tab === "library" && top?.kind === "playlist" && top.id === id;
  return (
    <aside className="glass sidebar" aria-label="사이드바">
      <h1>YouTube 탐색기</h1>
      <div onFocus={() => tab !== "search" && nav.tab("search")}>
        <SearchField inputRef={input} />
      </div>
      <div className="side-scroll">
        {(["home", "library", "settings"] as const).map((id) => (
          <button key={id} aria-current={tab === id && !(id === "library" && top) ? "page" : undefined} onClick={() => nav.tab(id)}>
            <Icon n={id} size={22} />
            <span>{TABS.find((t) => t[0] === id)![1]}</span>
          </button>
        ))}
        <button aria-current={tab === "library" && top?.kind === "recycle" ? "page" : undefined} onClick={() => nav.show("library", { kind: "recycle" })}>
          <Icon n="trash" size={22} />
          <span>휴지통</span>
        </button>
        <h2>
          플레이리스트
          <button aria-label="새 플레이리스트" onClick={() => void act.newPlaylist()}>
            <Icon n="add" size={18} />
          </button>
        </h2>
        {[...(likes ? [likes] : []), ...playlists].map((p) => (
          <button key={p.id} aria-current={at(p.id) ? "page" : undefined} onClick={() => nav.show("library", { kind: "playlist", id: p.id })}>
            <Icon n={p.special === "likes" ? "heart" : "queue"} size={20} />
            <span>{p.title}</span>
            <small>{p.itemCount}</small>
          </button>
        ))}
      </div>
    </aside>
  );
}

function Shell({ onSignOut }: { onSignOut: () => void }) {
  const layout = useAtomValue(layoutAtom);
  const { tab, stacks } = useAtomValue(navAtom);
  const hasPlayer = !!useAtomValue(playerAtom);
  const setMin = useSetAtom(barsMinAtom);
  const [seen, setSeen] = useState<Set<Tab>>(() => new Set([tab]));
  if (!seen.has(tab)) setSeen(new Set(seen).add(tab));
  useEffect(() => setMin(false), [tab, stacks, setMin]);
  const split = isSplit(layout);
  const roots: Record<Tab, React.ReactNode> = {
    home: <HomeScreen />,
    library: <LibraryScreen />,
    search: <SearchScreen field={layout !== "compact" && layout !== "duo-tall" && layout !== "pad"} Field={SearchField} />,
    settings: <SettingsScreen onSignOut={onSignOut} />,
  };
  return (
    <div className="shell" data-player={hasPlayer || undefined}>
      <main>
        {ALL.map((id) =>
          seen.has(id) ? (
            <div key={id} className="tab" data-active={tab === id || undefined}>
              {split && id === "library" ? (
                <>
                  <div className="pane list-pane">{roots.library}</div>
                  <Stack
                    tab={id}
                    placeholder
                    root={
                      <div className="empty">
                        <Icon n="library" size={52} />
                        <p>플레이리스트를 선택하세요</p>
                      </div>
                    }
                  />
                </>
              ) : (
                <Stack tab={id} root={roots[id]} />
              )}
            </div>
          ) : null,
        )}
      </main>
      {layout === "pad" ? <Sidebar /> : <TabBar side={layout === "duo" || layout === "duo-wide"} />}
      {hasPlayer && <Player />}
    </div>
  );
}

export function IosApp({ onReady }: { onReady: () => void }) {
  const store = useStore();
  const nav = useNav();
  const dark = useDarkMode();
  usePwaSetup();
  const { w, h } = useViewport();
  const layout = pickLayout(w, h);
  const setLayout = useSetAtom(layoutAtom);
  const probe = useRef<HTMLSpanElement>(null);
  const [side, setSide] = useState<"left" | "right">("right");
  useLayoutEffect(() => {
    setLayout(layout);
    // Duo의 세로 바는 카메라가 있는 쪽에 놓인다: 가로로 들면 안전 영역이 더 넓은 쪽
    const cs = getComputedStyle(probe.current!);
    setSide(w > h && parseFloat(cs.paddingLeft) > parseFloat(cs.paddingRight) ? "left" : "right");
  }, [layout, setLayout, w, h]);

  const s = useSession({
    signOutHint: "설정에서 로그아웃한 뒤 다시 로그인해 주세요.",
    onEnter: (open) => {
      if (open === "library") nav.tab("library");
      if (open === "recycle") nav.show("library", { kind: "recycle" });
    },
  });
  useEffect(() => {
    const color = dark ? "#000000" : "#ffffff";
    setThemeColor(color);
    document.documentElement.style.backgroundColor = document.body.style.backgroundColor = color;
  }, [dark]);
  useEffect(() => {
    if (!s.booting) onReady();
  }, [s.booting, onReady]);

  const signOut = async () => {
    const ok = await ask<boolean>(store, {
      type: "confirm",
      title: "로그아웃하겠습니까?",
      message: s.session?.mode === "demo" ? "데모 데이터는 이 기기에 남아 있습니다." : "이 기기에 저장된 로그인 정보를 지웁니다.",
      ok: "로그아웃",
      danger: true,
    });
    if (!ok) return;
    nav.reset();
    s.signOut();
  };

  return (
    <div className="app" data-layout={layout} data-side={side}>
      <span ref={probe} className="probe" />
      {s.booting ? null : s.session ? <Shell onSignOut={signOut} /> : <SignInScreen busy={s.busy} error={s.error} signIn={s.signIn} />}
      <Toasts />
      <Layers />
    </div>
  );
}
