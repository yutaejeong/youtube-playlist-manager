"use client";

import { useAtomValue, useStore } from "jotai";
import { useEffect, useRef, useState } from "react";
import { selectAtom } from "jotai/utils";
import { MAIN_EXPLORER, defaultWindows, explorerTabsAtom, newTab, windowsAtom } from "@/store/atoms";
import { usePwaSetup } from "@/hooks/install";
import { useDarkMode } from "@/hooks/theme";
import { openDialog, pushToast } from "@/hooks/ui";
import { useSession } from "@/hooks/useSession";
import { setThemeColor } from "@/lib/platform";
import { Explorer } from "./explorer/Explorer";
import { MediaPlayer } from "./player/MediaPlayer";
import { ConfirmDialog } from "./shell/Dialog";
import { DialogHost, DragHint, MenuHost, ProgressHost, ToastHost } from "./shell/Hosts";
import { LockScreen } from "./shell/LockScreen";
import { StartMenu, type StartMenuHandle } from "./shell/StartMenu";
import { Taskbar } from "./shell/Taskbar";
import { Wallpaper } from "./shell/Wallpaper";
import { destroyExplorerWindow, navigateExplorer, reconcileWindows } from "./shell/nav";
import { SnapOverlays } from "./shell/SnapOverlays";
import { Window } from "./shell/Window";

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

export default function App({ onReady }: { onReady: () => void }) {
  const store = useStore();
  const dark = useDarkMode();
  usePwaSetup();
  const { session, booting, busy, error, signIn, signOut } = useSession({
    signOutHint: "시작 메뉴 → 전원 → 로그아웃 후 다시 로그인해 주세요.",
    onEnter: (open) => {
      reconcileWindows(store);
      if (open) navigateExplorer(store, { kind: open });
    },
  });
  const [locked, setLocked] = useState(false);

  useEffect(() => setThemeColor("#0a2a63"), []);
  useEffect(() => {
    if (!booting) onReady();
  }, [booting, onReady]);

  const signInGoogle = () => signIn("google");

  const signInDemo = async () => {
    if (await signIn("demo"))
      pushToast(store, {
        title: "데모 모드로 시작했습니다",
        message: "가상의 플레이리스트로 모든 기능을 자유롭게 시험해 보세요. 변경 사항은 이 브라우저에만 저장됩니다.",
        kind: "info",
      }, 8000);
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
    signOut();
    const t = newTab();
    store.set(explorerTabsAtom, { [MAIN_EXPLORER]: { tabs: [t], activeId: t.id } });
    store.set(windowsAtom, defaultWindows);
  };

  // 세션을 복원하는 동안은 부팅 화면(BootLoader)이 위를 덮고 있다
  if (booting) return null;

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
