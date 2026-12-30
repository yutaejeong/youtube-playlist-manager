"use client";

import { useAtom } from "jotai";
import { playerAtom } from "@/store/atoms";
import { PlayerAppIcon } from "../icons";
import { Window, WindowControls, useWin } from "../shell/Window";
import { PlayerBody } from "./PlayerBody";

function TitleBar({ title }: { title?: string }) {
  const win = useWin();
  return (
    <div className="flex h-9 shrink-0 items-center pl-3 text-[12px]" style={{ background: "#1c1c1c" }} onPointerDown={win.startDrag} onDoubleClick={win.toggleMax}>
      <PlayerAppIcon size={16} />
      <span className="ml-2 flex-1 truncate text-white/85">미디어 플레이어{title ? ` — ${title}` : ""}</span>
      <div className="h-9 text-white">
        <WindowControls />
      </div>
    </div>
  );
}

export function MediaPlayer() {
  const [player, setPlayer] = useAtom(playerAtom);
  if (!player) return null;
  return (
    <Window id="player" label="미디어 플레이어" minW={420} minH={300} onClose={() => setPlayer(null)}>
      <PlayerBody titleBar={(title) => <TitleBar title={title} />} />
    </Window>
  );
}
