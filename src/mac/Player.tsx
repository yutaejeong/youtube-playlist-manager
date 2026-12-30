"use client";

import { useAtom } from "jotai";
import { PlayerBody } from "@/components/player/PlayerBody";
import { useWin } from "@/components/shell/windowFrame";
import { playerAtom } from "@/store/atoms";
import { Lights, MacWindow } from "./MacWindow";

function TitleBar({ title }: { title?: string }) {
  const win = useWin();
  return (
    <div className="player-title" onPointerDown={win.startDrag} onDoubleClick={win.toggleMax}>
      <Lights />
      <strong>{title ?? "미디어 플레이어"}</strong>
    </div>
  );
}

export function Player() {
  const [player, setPlayer] = useAtom(playerAtom);
  if (!player) return null;
  return (
    <MacWindow id="player" label="미디어 플레이어" minW={420} minH={300} onClose={() => setPlayer(null)}>
      <PlayerBody titleBar={(title) => <TitleBar title={title} />} />
    </MacWindow>
  );
}
