"use client";

import { useAtomValue, useStore } from "jotai";
import { useEffect, useState } from "react";
import { DialogHost, DragHint } from "@/components/shell/Hosts";
import { destroyExplorerWindow } from "@/components/shell/nav";
import { useDesktop } from "@/components/useDesktop";
import { usePwaSetup } from "@/hooks/install";
import { useDarkMode } from "@/hooks/theme";
import { setThemeColor } from "@/lib/platform";
import { explorerWinIdsAtom, snapPreviewAtom } from "@/store/atoms";
import { Backdrop } from "./Backdrop";
import { Dock } from "./Dock";
import { Finder } from "./Finder";
import { Login } from "./Login";
import { MacWindow } from "./MacWindow";
import { MacMenuHost } from "./Menu";
import { MenuBar } from "./MenuBar";
import { Banners, CopyProgress } from "./Notices";
import { Player } from "./Player";
import { Settings } from "./Settings";
import { Spotlight } from "./Spotlight";
import { placeMainWindow } from "./state";

/** 가장자리로 끌 때 놓일 자리 */
function TilePreview() {
  const z = useAtomValue(snapPreviewAtom);
  if (!z) return null;
  return <div className="tile-preview" style={{ left: `${z.x * 100}%`, top: `${z.y * 100}%`, width: `${z.w * 100}%`, height: `${z.h * 100}%` }} />;
}

function Desktop({ dark, onSignOut, onLock }: { dark: boolean; onSignOut: () => void; onLock: () => void }) {
  const store = useStore();
  const ids = useAtomValue(explorerWinIdsAtom);
  return (
    <div className="mac-desktop">
      <Backdrop dark={dark} />
      <MenuBar onLock={onLock} onSignOut={onSignOut} />
      <div data-desktop className="mac-area">
        {ids
          .split("|")
          .filter(Boolean)
          .map((id) => (
            <MacWindow key={id} id={id} label="YouTube 탐색기" onClose={() => destroyExplorerWindow(store, id)}>
              <Finder winId={id} />
            </MacWindow>
          ))}
        <Player />
        <Settings />
        <TilePreview />
      </div>
      <Dock />
      <Spotlight />
    </div>
  );
}

const firstVisit = () => sessionStorage.getItem("ytpm-windows") === null;

export default function MacApp({ onReady }: { onReady: () => void }) {
  const store = useStore();
  const dark = useDarkMode();
  usePwaSetup();
  // 세션 복원이 창 상태를 저장하기 전에 정해야 한다
  useState(() => firstVisit() && placeMainWindow(store));
  const { session, booting, busy, error, signInGoogle, signInDemo, doSignOut } = useDesktop("메뉴 막대의 앱 메뉴에서 로그아웃한 뒤 다시 로그인해 주세요.");
  const [locked, setLocked] = useState(false);

  useEffect(() => setThemeColor(dark ? "#1a1a3f" : "#8fbfee"), [dark]);
  useEffect(() => {
    if (!booting) onReady();
  }, [booting, onReady]);
  if (booting) return null;

  const signOut = async () => {
    await doSignOut();
    placeMainWindow(store);
  };

  return (
    <>
      {session && !locked ? (
        <Desktop dark={dark} onSignOut={signOut} onLock={() => setLocked(true)} />
      ) : (
        <Login dark={dark} busy={busy} error={error} onGoogle={signInGoogle} onDemo={signInDemo} unlock={session ? { name: session.user.name, run: () => setLocked(false) } : undefined} />
      )}
      <MacMenuHost />
      <DialogHost />
      <CopyProgress />
      <Banners />
      <DragHint />
    </>
  );
}
