"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";
import { getBackend, setAuthErrorHandler } from "@/lib/backend";
import { friendlyError } from "@/lib/backend/types";
import { clearToken, loadToken, requestAccessToken } from "@/lib/auth";
import { selectAtom } from "jotai/utils";
import {
  MAIN_EXPLORER,
  authExpiredAtom,
  clipboardAtom,
  defaultWindows,
  explorerTabsAtom,
  lastModeAtom,
  playerAtom,
  sessionAtom,
  settingsAtom,
  undoStackAtom,
  windowsAtom,
  newTab,
  type Mode,
} from "@/store/atoms";
import { openDialog, pushToast } from "@/hooks/ui";
import { Explorer } from "./explorer/Explorer";
import { Spinner } from "./icons";
import { MediaPlayer } from "./player/MediaPlayer";
import { ConfirmDialog } from "./shell/Dialog";
import { DialogHost, DragHint, MenuHost, ProgressHost, ToastHost } from "./shell/Hosts";
import { LockScreen } from "./shell/LockScreen";
import { StartMenu, type StartMenuHandle } from "./shell/StartMenu";
import { Taskbar } from "./shell/Taskbar";
import { Wallpaper } from "./shell/Wallpaper";
import { usePwaSetup } from "@/hooks/install";
import { destroyExplorerWindow, navigateExplorer, reconcileWindows } from "./shell/nav";
import { SnapOverlays } from "./shell/SnapOverlays";
import { Window } from "./shell/Window";

function useDarkMode() {
  const { theme } = useAtomValue(settingsAtom);
  const [sysDark, setSysDark] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => setSysDark(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const dark = theme === "dark" || (theme === "system" && sysDark);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }, [dark]);
  return dark;
}

/** 열린 탐색기 창 id 목록만 구독 (창을 끌 때마다 바탕 화면 전체가 다시 그려지지 않게) */
const explorerWinIdsAtom = selectAtom(
  windowsAtom,
  (w) =>
    Object.keys(w)
      .filter((id) => w[id].kind === "explorer" && w[id].open)
      .join("|"),
);

function ExplorerWindow({ id }: { id: string }) {
  const store = useStore();
  return (
    <Window id={id} label="YouTube 탐색기" onClose={() => destroyExplorerWindow(store, id)}>
      <Explorer winId={id} />
    </Window>
  );
}

function Desktop({ dark, onSignOut, onLock }: { dark: boolean; onSignOut: () => void; onLock: () => void }) {
  const ids = useAtomValue(explorerWinIdsAtom);
  const start = useRef<StartMenuHandle>(null);
  return (
    <div className="fixed inset-0 overflow-hidden">
      <div className="absolute inset-0">
        <Wallpaper dark={dark} />
      </div>
      {/* 상태 표시줄(노치) 아래 글자가 잘 보이도록 살짝 어둡게 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/30 to-transparent" style={{ height: "var(--sat)" }} />
      <div
        data-desktop
        className="absolute isolate"
        style={{ top: "var(--sat)", left: "var(--sal)", right: "var(--sar)", bottom: "var(--taskbar-h)" }}
      >
        {ids
          .split("|")
          .filter(Boolean)
          .map((id) => (
            <ExplorerWindow key={id} id={id} />
          ))}
        <MediaPlayer />
        <SnapOverlays />
      </div>
      <StartMenu ref={start} onSignOut={onSignOut} onLock={onLock} />
      <Taskbar onSearch={() => start.current?.focusSearch()} />
    </div>
  );
}

export default function App() {
  const store = useStore();
  const qc = useQueryClient();
  const dark = useDarkMode();
  usePwaSetup();
  const [session, setSession] = useAtom(sessionAtom);
  const [lastMode, setLastMode] = useAtom(lastModeAtom);
  const setExpired = useSetAtom(authExpiredAtom);
  const [booting, setBooting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  const enter = useCallback(
    async (mode: Mode) => {
      const me = await getBackend(mode).getMe();
      setSession({ mode, user: me });
      setLastMode(mode);
      reconcileWindows(store);
      // 홈 화면 바로 가기(manifest shortcuts): /?open=library
      const open = new URLSearchParams(window.location.search).get("open");
      if (open === "library" || open === "recycle" || open === "home") {
        navigateExplorer(store, { kind: open });
        window.history.replaceState(null, "", "/");
      }
    },
    [setSession, setLastMode, store],
  );

  // 세션 복원
  useEffect(() => {
    (async () => {
      try {
        if (lastMode === "demo") await enter("demo");
        else if (lastMode === "google" && loadToken()) await enter("google");
      } catch (e) {
        if (lastMode === "google") clearToken();
        setError(friendlyError(e));
      } finally {
        setBooting(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 토큰 만료 → 다시 로그인
  useEffect(() => {
    let showing = false;
    setAuthErrorHandler(() => {
      if (showing || store.get(sessionAtom)?.mode !== "google") return;
      showing = true;
      setExpired(true);
      requestAccessToken({ prompt: "" })
        .then(() => {
          pushToast(store, { title: "다시 로그인했습니다", message: "작업을 다시 시도해 주세요.", kind: "success" });
          qc.invalidateQueries();
        })
        .catch(() => {
          pushToast(store, { title: "로그인이 만료되었습니다", message: "시작 메뉴 → 전원 → 로그아웃 후 다시 로그인해 주세요.", kind: "error" }, 10000);
        })
        .finally(() => {
          showing = false;
          setExpired(false);
        });
    });
  }, [store, qc, setExpired]);

  const signInGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      await requestAccessToken({ prompt: "select_account" });
      await enter("google");
    } catch (e) {
      clearToken();
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const signInDemo = async () => {
    setBusy(true);
    setError(null);
    try {
      await enter("demo");
      pushToast(store, {
        title: "데모 모드로 시작했습니다",
        message: "가상의 플레이리스트로 모든 기능을 자유롭게 시험해 보세요. 변경 사항은 이 브라우저에만 저장됩니다.",
        kind: "info",
      }, 8000);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const doSignOut = async () => {
    const r = await openDialog<{ ok: boolean; checked: boolean }>(store, (close) => (
      <ConfirmDialog
        title="로그아웃"
        message={
          session?.mode === "demo"
            ? "데모 모드를 종료할까요? 데모 데이터는 이 브라우저에 남아 있습니다."
            : "로그아웃할까요? 이 탭의 액세스 토큰이 폐기됩니다."
        }
        okLabel="로그아웃"
        close={close}
      />
    ));
    if (!r?.ok) return;
    if (session?.mode === "google") clearToken();
    setLastMode(null);
    setSession(null);
    qc.clear();
    store.set(clipboardAtom, null);
    store.set(undoStackAtom, []);
    store.set(playerAtom, null);
    const t = newTab();
    store.set(explorerTabsAtom, { [MAIN_EXPLORER]: { tabs: [t], activeId: t.id } });
    store.set(windowsAtom, defaultWindows);
    setError(null);
  };

  if (booting) {
    // iOS 시작 화면(public/splash)과 같은 모습으로 이어지게
    return (
      <div className="fixed inset-0 text-white">
        <Wallpaper dark={dark} />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,20,60,.28), rgba(0,10,40,.12) 45%, rgba(0,10,40,.35))" }} />
        <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ paddingBottom: "8vh" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/app-tile.svg" alt="" className="h-[24vmin] max-h-[160px] w-[24vmin] max-w-[160px] drop-shadow-xl" />
        </div>
        <div className="absolute inset-x-0 flex justify-center" style={{ bottom: "calc(18vh + var(--sab))" }}>
          <Spinner size={28} />
        </div>
      </div>
    );
  }

  return (
    <>
      {session && !locked ? (
        <Desktop dark={dark} onSignOut={doSignOut} onLock={() => setLocked(true)} />
      ) : session && locked ? (
        <LockScreen
          dark={dark}
          busy={false}
          error={null}
          onGoogle={() => {}}
          onDemo={() => {}}
          unlockName={session.user.name}
          onUnlock={() => setLocked(false)}
        />
      ) : (
        <LockScreen dark={dark} busy={busy} error={error} onGoogle={signInGoogle} onDemo={signInDemo} />
      )}
      <MenuHost />
      <DialogHost />
      <ProgressHost />
      <ToastHost />
      <DragHint />
    </>
  );
}
