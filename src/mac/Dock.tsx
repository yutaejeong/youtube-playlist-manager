"use client";

import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import { useRef, useState, type ReactNode } from "react";
import { dnd } from "@/components/explorer/dnd";
import { playlistEntry, videoEntry } from "@/components/explorer/model";
import { destroyExplorerWindow, navigateExplorer, openExplorerWindow, showExplorer, showWindow } from "@/components/shell/nav";
import { useWindowMeta } from "@/components/shell/winMeta";
import { useMode } from "@/hooks/data";
import { useContextMenu } from "@/hooks/ui";
import { binAtom, dragHintAtom, windowsAtom, type MenuItem, type WinId } from "@/store/atoms";
import { AppTile, type AppName } from "./icons";
import { frontFinder, openSettings, spotlightAtom } from "./state";

function Item({ n, label, running, onClick, menu, children, ...rest }: { n: AppName; label: string; running?: boolean; onClick: () => void; menu?: () => MenuItem[]; children?: ReactNode } & Pick<React.HTMLAttributes<HTMLButtonElement>, "onDragOver" | "onDragLeave" | "onDrop"> & { "data-over"?: boolean }) {
  const popup = useContextMenu();
  return (
    <button
      className="dock-item"
      aria-label={running ? `${label}, 실행 중` : label}
      onClick={onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        if (menu) popup.openBelow(e.currentTarget, menu());
      }}
      {...rest}
    >
      <AppTile n={n} />
      {children}
      {running && <i aria-hidden />}
      <span className="dock-tip" aria-hidden>
        {label}
      </span>
    </button>
  );
}

function Minimized({ id }: { id: WinId }) {
  const store = useStore();
  const meta = useWindowMeta(id);
  return (
    <button className="dock-item" aria-label={`최소화된 윈도우: ${meta.title}`} onClick={() => showWindow(store, id)}>
      <span className="mini" aria-hidden>
        {meta.icon}
      </span>
      <span className="dock-tip" aria-hidden>
        {meta.title}
      </span>
    </button>
  );
}

export function Dock() {
  const store = useStore();
  const wins = useAtomValue(windowsAtom);
  const bin = useAtomValue(binAtom)[useMode()] ?? [];
  const setSpot = useSetAtom(spotlightAtom);
  const [hint, setHint] = useAtom(dragHintAtom);
  const [over, setOver] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const explorers = Object.keys(wins).filter((id) => wins[id].kind === "explorer" && wins[id].open);
  const mini = Object.keys(wins).filter((id) => wins[id].open && wins[id].min);

  // 포인터에서 가까운 아이콘일수록 커진다
  const magnify = (x: number | null) => {
    for (const el of bar.current?.querySelectorAll<HTMLElement>(".dock-item") ?? []) {
      const r = el.getBoundingClientRect();
      const d = x === null ? Infinity : Math.abs(x - (r.left + r.width / 2));
      el.style.setProperty("--near", String(d > 130 ? 0 : Math.cos((d / 130) * (Math.PI / 2)).toFixed(3)));
    }
  };

  const drop = () => {
    const p = dnd.get();
    dnd.set(null);
    setOver(false);
    setHint(null);
    if (!p) return;
    void frontFinder(store)?.cmd.remove(false, p.kind === "videos" ? p.items.map(videoEntry) : p.playlists.map(playlistEntry));
  };

  return (
    <footer className="dock-wrap">
      <div ref={bar} className="dock glass" role="toolbar" aria-label="Dock" onPointerMove={(e) => e.pointerType === "mouse" && magnify(e.clientX)} onPointerLeave={() => magnify(null)}>
        <Item
          n="finder"
          label="YouTube 탐색기"
          running={explorers.length > 0}
          onClick={() => showExplorer(store)}
          menu={() => [
            { label: "새로운 윈도우", onClick: () => openExplorerWindow(store) },
            { label: "모든 윈도우 보기", disabled: !explorers.length, onClick: () => explorers.forEach((id) => showWindow(store, id)) },
            { divider: true },
            { label: "모든 윈도우 닫기", disabled: !explorers.length, onClick: () => explorers.forEach((id) => destroyExplorerWindow(store, id)) },
          ]}
        />
        <Item n="search" label="검색" onClick={() => setSpot(true)} />
        <Item n="player" label="미디어 플레이어" running={!!wins.player?.open} onClick={() => (wins.player?.open ? showWindow(store, "player") : showExplorer(store))} />
        <Item n="settings" label="설정" running={!!wins.settings?.open} onClick={() => openSettings(store)} />
        <hr />
        {mini.map((id) => (
          <Minimized key={id} id={id} />
        ))}
        <Item
          n={bin.length ? "trashFull" : "trash"}
          label="휴지통"
          onClick={() => navigateExplorer(store, { kind: "recycle" })}
          data-over={over || undefined}
          onDragOver={(e) => {
            const p = dnd.get();
            if (!p || (p.kind === "videos" && p.sourceReadOnly)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            setOver(true);
            if (hint?.text !== "휴지통으로 이동") setHint({ x: e.clientX, y: e.clientY - 60, text: "휴지통으로 이동" });
          }}
          onDragLeave={() => {
            setOver(false);
            setHint(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            drop();
          }}
          menu={() => [
            { label: "열기", onClick: () => navigateExplorer(store, { kind: "recycle" }) },
            { label: "휴지통 비우기…", disabled: !bin.length, onClick: () => void frontFinder(store)?.cmd.emptyBin() },
          ]}
        />
      </div>
    </footer>
  );
}
