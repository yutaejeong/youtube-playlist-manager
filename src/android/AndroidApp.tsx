"use client";

import { useAtomValue, useStore } from "jotai";
import { useEffect, useRef, useState } from "react";
import { usePwaSetup } from "@/hooks/install";
import { useDarkMode } from "@/hooks/theme";
import { useSession } from "@/hooks/useSession";
import { setThemeColor } from "@/lib/platform";
import { useActions } from "@/mobile/actions";
import { BACK, installBackHandler, useBack } from "@/mobile/back";
import { ask } from "@/mobile/layers";
import { navAtom, playerExpandedAtom, useNav, type RouteEntry, type Tab } from "@/mobile/nav";
import { Toasts } from "@/mobile/overlays";
import { StackView } from "@/mobile/StackView";
import { useViewport } from "@/mobile/viewport";
import { playerAtom } from "@/store/atoms";
import { Icon } from "./icons";
import { Layers } from "./Layers";
import { Player } from "./Player";
import { PlaylistScreen } from "./PlaylistScreen";
import { attachRipple } from "./ripple";
import { HomeScreen, LibraryScreen, RecycleScreen, SearchScreen, SettingsScreen, SignInScreen } from "./screens";

const TABS = [
  ["home", "홈", "homeFill"],
  ["library", "플레이리스트", "libraryFill"],
  ["search", "검색", "searchFill"],
  ["settings", "설정", "settingsFill"],
] as const;

/** 쌓인 화면 하나마다 시스템 뒤로 가기 한 번 */
function BackPage({ active, children }: { active: boolean; children: React.ReactNode }) {
  const nav = useNav();
  useBack(active, BACK.page, nav.pop);
  return <>{children}</>;
}

function Shell({ onSignOut, layout }: { onSignOut: () => void; layout: string }) {
  const { tab, stacks } = useAtomValue(navAtom);
  const nav = useNav();
  const act = useActions();
  const hasPlayer = !!useAtomValue(playerAtom);
  const [seen, setSeen] = useState<Set<Tab>>(() => new Set([tab]));
  if (!seen.has(tab)) setSeen(new Set(seen).add(tab));
  useBack(tab !== "home", BACK.tab, () => nav.tab("home"));
  const split = layout === "expanded";

  const roots: Record<Tab, React.ReactNode> = {
    home: <HomeScreen />,
    library: <LibraryScreen />,
    search: <SearchScreen active={tab === "search"} />,
    settings: <SettingsScreen onSignOut={onSignOut} />,
  };
  const renderIn = (t: Tab, r: RouteEntry) => (
    <BackPage active={t === tab}>
      {r.kind === "playlist" ? <PlaylistScreen id={r.id} pane={split && t === "library" && stacks[t][0]?.key === r.key} /> : <RecycleScreen />}
    </BackPage>
  );

  return (
    <div className="shell" data-player={hasPlayer || undefined}>
      <nav className="nav" aria-label="주요 메뉴">
        {layout !== "compact" && (
          <button className="fab rail-fab r" aria-label="새 플레이리스트" onClick={() => void act.newPlaylist()}>
            <Icon n="add" />
          </button>
        )}
        {TABS.map(([id, label, fill]) => (
          <button key={id} className="nav-item" aria-current={tab === id ? "page" : undefined} onClick={() => nav.tab(id)}>
            <span className="nav-pill r">
              <Icon n={tab === id ? fill : id} />
            </span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <main className="panes">
        {TABS.map(([id]) =>
          seen.has(id) ? (
            <div key={id} className="tab" data-active={tab === id || undefined} data-split={(split && id === "library") || undefined}>
              {split && id === "library" ? (
                <>
                  <div className="pane list-pane">{roots.library}</div>
                  <div className="pane">
                    <StackView
                      entries={stacks[id]}
                      exitMs={250}
                      render={(r) => renderIn(id, r)}
                      root={
                        <div className="empty">
                          <Icon n="library" size={48} />
                          <p>왼쪽에서 플레이리스트를 고르세요</p>
                        </div>
                      }
                    />
                  </div>
                </>
              ) : (
                <div className="pane">
                  <StackView entries={stacks[id]} root={roots[id]} render={(r) => renderIn(id, r)} exitMs={250} />
                </div>
              )}
            </div>
          ) : null,
        )}
      </main>
      {hasPlayer && <Player />}
    </div>
  );
}

export function AndroidApp({ onReady }: { onReady: () => void }) {
  const store = useStore();
  const nav = useNav();
  const root = useRef<HTMLDivElement>(null);
  const dark = useDarkMode();
  usePwaSetup();
  const { w, h } = useViewport();
  const layout = w >= 840 && h >= 480 ? "expanded" : w >= 600 ? "medium" : "compact";
  const expanded = useAtomValue(playerExpandedAtom);
  const s = useSession({
    signOutHint: "설정에서 로그아웃한 뒤 다시 로그인해 주세요.",
    onEnter: (open) => {
      if (open === "library") nav.tab("library");
      if (open === "recycle") nav.show("library", { kind: "recycle" });
    },
  });

  useEffect(installBackHandler, []);
  useEffect(() => attachRipple(root.current!), []);
  useEffect(() => {
    // 상태 표시줄을 지금 화면의 위쪽 색과 맞춘다
    const v = layout === "expanded" && !expanded ? "--surface-container" : "--surface";
    const color = getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    setThemeColor(color);
    document.documentElement.style.backgroundColor = color;
  }, [dark, layout, expanded]);
  useEffect(() => {
    if (!s.booting) onReady();
  }, [s.booting, onReady]);

  const signOut = async () => {
    const ok = await ask<boolean>(store, {
      type: "confirm",
      title: "로그아웃할까요?",
      message: s.session?.mode === "demo" ? "데모 데이터는 이 기기에 남아 있습니다." : "이 기기에 저장된 로그인 정보를 지웁니다.",
      ok: "로그아웃",
    });
    if (!ok) return;
    nav.reset();
    s.signOut();
  };

  return (
    <div ref={root} className="app" data-layout={layout}>
      {s.booting ? null : s.session ? (
        <Shell onSignOut={signOut} layout={layout} />
      ) : (
        <SignInScreen busy={s.busy} error={s.error} signIn={s.signIn} />
      )}
      <Toasts />
      <Layers />
    </div>
  );
}
