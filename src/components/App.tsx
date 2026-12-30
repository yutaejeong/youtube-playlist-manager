"use client";

import { useAtomValue, useStore } from "jotai";
import { useEffect, useRef, useState } from "react";
import { explorerWinIdsAtom } from "@/store/atoms";
import { usePwaSetup } from "@/hooks/install";
import { useDarkMode } from "@/hooks/theme";
import { setThemeColor } from "@/lib/platform";
import { Explorer } from "./explorer/Explorer";
import { MediaPlayer } from "./player/MediaPlayer";
import { DialogHost, DragHint, MenuHost, ProgressHost, ToastHost } from "./shell/Hosts";
import { LockScreen } from "./shell/LockScreen";
import { StartMenu, type StartMenuHandle } from "./shell/StartMenu";
import { Taskbar } from "./shell/Taskbar";
import { Wallpaper } from "./shell/Wallpaper";
import { destroyExplorerWindow } from "./shell/nav";
import { SnapOverlays } from "./shell/SnapOverlays";
import { Window } from "./shell/Window";
import { useDesktop } from "./useDesktop";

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
  const dark = useDarkMode();
  usePwaSetup();
  const { session, booting, busy, error, signInGoogle, signInDemo, doSignOut } = useDesktop("시작 메뉴 → 전원 → 로그아웃 후 다시 로그인해 주세요.");
  const [locked, setLocked] = useState(false);

  useEffect(() => setThemeColor("#0a2a63"), []);
  useEffect(() => {
    if (!booting) onReady();
  }, [booting, onReady]);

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
