"use client";

import {
  ChevronDown12Regular,
  ChevronRight12Regular,
  Delete20Regular,
  FolderOpen20Regular,
  Home20Regular,
  Info20Regular,
  Pin12Filled,
  Pin20Regular,
  PinOff20Regular,
  Play20Regular,
  TabAdd20Regular,
  WindowNew20Regular,
  ClipboardPaste20Regular,
} from "@fluentui/react-icons";
import { useSetAtom } from "jotai";
import { useState } from "react";
import { useContextMenu } from "@/hooks/ui";
import { extractVideoIds } from "@/lib/format";
import { say } from "@/lib/keys";
import type { Loc, Playlist } from "@/lib/types";
import { dragHintAtom } from "@/store/atoms";
import { FolderIcon, RecycleBinIcon, Spinner } from "../icons";
import type { Commands } from "./commands";
import { DND_MIME, dnd, dropEffectFor } from "./dnd";
import { sameLoc, useExplorer } from "./model";

export function useDropTarget(cmd: Commands, target: Playlist | undefined) {
  const [over, setOver] = useState(false);
  const setHint = useSetAtom(dragHintAtom);
  if (!target || target.readOnly) return { over: false, props: {} };
  return {
    over,
    props: {
      onDragOver: (e: React.DragEvent) => {
        const payload = dnd.get();
        const external = !payload && (e.dataTransfer.types.includes("text/uri-list") || e.dataTransfer.types.includes("text/plain"));
        if (!payload && !external) return;
        const eff = external ? "copy" : dropEffectFor(payload, target.id, e);
        if (eff === "none") return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = eff;
        setOver(true);
        setHint({ x: e.clientX, y: e.clientY, text: `${eff === "move" ? "→ 이동" : "+ 복사"}: ${target.title}` });
      },
      onDragLeave: () => {
        setOver(false);
        setHint(null);
      },
      onDrop: async (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        setHint(null);
        const payload = dnd.get();
        dnd.set(null);
        if (!payload) {
          const text = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
          const ids = extractVideoIds(text);
          if (!ids.length) return;
          const infos = await cmd.ops.backend.lookupVideos(ids);
          if (infos.length) await cmd.putVideos(target.id, infos, "add");
          return;
        }
        const eff = dropEffectFor(payload, target.id, e);
        if (eff === "none") return;
        if (payload.kind === "videos") await cmd.putVideos(target.id, payload.items, eff);
        else {
          const vids = [];
          for (const p of payload.playlists) vids.push(...(await cmd.ops.ensureItems(p.id)).filter((i) => !i.unavailable));
          await cmd.putVideos(target.id, vids, "add");
        }
      },
    },
  };
}

function NavItem({
  loc,
  label,
  icon,
  depth = 0,
  playlist,
  cmd,
  right,
  onContext,
}: {
  loc: Loc;
  label: string;
  icon: React.ReactNode;
  depth?: number;
  playlist?: Playlist;
  cmd: Commands;
  right?: React.ReactNode;
  onContext?: (e: React.MouseEvent) => void;
}) {
  const m = useExplorer();
  const active = sameLoc(m.loc, loc);
  const drop = useDropTarget(cmd, playlist);
  return (
    <button
      className={`relative flex h-8 w-full items-center gap-2 rounded-[4px] pr-2 text-left text-[13px] ${
        active ? "bg-[var(--sel)]" : drop.over ? "bg-[var(--sel-hover)]" : "hover:bg-[var(--hover)]"
      }`}
      style={{ paddingLeft: 10 + depth * 16, outline: drop.over ? "1px solid var(--sel-border)" : undefined }}
      onClick={(e) => m.navigate(loc, { newTab: e.ctrlKey || e.metaKey })}
      onAuxClick={(e) => e.button === 1 && m.navigate(loc, { newTab: true })}
      onContextMenu={(e) => {
        e.preventDefault();
        onContext?.(e);
      }}
      title={label}
      {...drop.props}
    >
      {active && <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-[var(--accent)]" />}
      <span className="flex w-5 shrink-0 items-center justify-center">{icon}</span>
      <span className="flex-1 truncate">{label}</span>
      {right}
    </button>
  );
}

/** 사이드바에 있는 플레이리스트의 상황에 맞는 메뉴 */
export function usePlaylistMenu(cmd: Commands) {
  const m = useExplorer();
  const menu = useContextMenu();
  const playlistMenu = (e: React.MouseEvent, p: Playlist) => {
    const pinnedNow = cmd.myPins.includes(p.id);
    menu.open(e, [
      { label: "열기", icon: <FolderOpen20Regular />, onClick: () => m.navigate({ kind: "playlist", id: p.id }) },
      { label: say("새 탭에서 열기", "새로운 탭에서 열기"), icon: <TabAdd20Regular />, onClick: () => m.navigate({ kind: "playlist", id: p.id }, { newTab: true }) },
      { label: say("새 창에서 열기", "새로운 윈도우에서 열기"), icon: <WindowNew20Regular />, onClick: () => m.navigate({ kind: "playlist", id: p.id }, { newWindow: true }) },
      {
        label: "모두 재생",
        icon: <Play20Regular />,
        onClick: async () => cmd.play((await cmd.ops.ensureItems(p.id)).filter((i) => !i.unavailable), 0, p.title),
      },
      { divider: true },
      { label: pinnedNow ? say("즐겨찾기에서 제거", "사이드바에서 제거") : say("즐겨찾기에 고정", "사이드바에 추가"), icon: pinnedNow ? <PinOff20Regular /> : <Pin20Regular />, onClick: () => cmd.togglePin(p) },
      { label: "붙여넣기", icon: <ClipboardPaste20Regular />, disabled: p.readOnly || !cmd.clipboard, onClick: () => cmd.paste(p.id) },
      { divider: true },
      {
        label: say("삭제", "휴지통으로 이동"),
        icon: <Delete20Regular />,
        disabled: p.readOnly,
        onClick: () => cmd.remove(false, [{ kind: "playlist", key: `p:${p.id}`, playlist: p }]),
      },
      { label: say("속성", "정보 가져오기"), icon: <Info20Regular />, onClick: () => cmd.properties({ kind: "playlist", key: `p:${p.id}`, playlist: p }) },
    ]);
  };
  return playlistMenu;
}

export function NavPane({ cmd }: { cmd: Commands }) {
  const m = useExplorer();
  const menu = useContextMenu();
  const playlistMenu = usePlaylistMenu(cmd);
  const [expanded, setExpanded] = useState(true);
  const pinned = cmd.myPins
    .map((id) => m.playlists?.find((p) => p.id === id) ?? (id === m.likesId ? m.likesPlaylist : undefined))
    .filter(Boolean) as Playlist[];

  return (
    <nav className="scroll flex h-full flex-col gap-0.5 px-1.5 py-2" aria-label="탐색 창">
      <NavItem cmd={cmd} loc={{ kind: "home" }} label="홈" icon={<Home20Regular className="text-accent" />} />
      {pinned.map((p) => (
        <NavItem
          key={`pin-${p.id}`}
          cmd={cmd}
          loc={{ kind: "playlist", id: p.id }}
          label={p.title}
          playlist={p}
          icon={<FolderIcon size={18} special={p.special} />}
          right={<Pin12Filled className="shrink-0 text-fg3" />}
          onContext={(e) => playlistMenu(e, p)}
        />
      ))}
      <div className="mx-2 my-1.5 h-px bg-[var(--stroke)]" />
      <div className="relative">
        <button
          className="absolute left-0 top-0 z-10 flex h-8 w-5 items-center justify-center text-fg2"
          onClick={() => setExpanded((v) => !v)}
          aria-label={expanded ? "접기" : "펼치기"}
        >
          {expanded ? <ChevronDown12Regular /> : <ChevronRight12Regular />}
        </button>
        <NavItem
          cmd={cmd}
          loc={{ kind: "library" }}
          label="내 플레이리스트"
          depth={0.6}
          icon={<FolderIcon size={18} />}
          right={m.playlistsLoading ? <Spinner size={12} /> : <span className="text-[11px] text-fg3">{m.playlists?.length ?? ""}</span>}
          onContext={(e) =>
            menu.open(e, [
              { label: "새 플레이리스트", icon: <FolderOpen20Regular />, onClick: () => { m.navigate({ kind: "library" }); setTimeout(cmd.newPlaylist); } },
            ])
          }
        />
      </div>
      {expanded &&
        (m.playlists ?? []).map((p) => (
          <NavItem
            key={p.id}
            cmd={cmd}
            loc={{ kind: "playlist", id: p.id }}
            label={p.title}
            playlist={p}
            depth={1.4}
            icon={<FolderIcon size={18} />}
            onContext={(e) => playlistMenu(e, p)}
          />
        ))}
      {m.likesId && (
        <NavItem
          cmd={cmd}
          loc={{ kind: "playlist", id: m.likesId }}
          label="좋아요 표시한 동영상"
          depth={expanded ? 1.4 : 0.6}
          icon={<FolderIcon size={18} special="likes" />}
          onContext={(e) => m.likesPlaylist && playlistMenu(e, m.likesPlaylist)}
        />
      )}
      <div className="mx-2 my-1.5 h-px bg-[var(--stroke)]" />
      <NavItem
        cmd={cmd}
        loc={{ kind: "recycle" }}
        label="휴지통"
        icon={<RecycleBinIcon size={20} full={m.bin.length > 0} />}
        right={m.bin.length ? <span className="text-[11px] text-fg3">{m.bin.length}</span> : null}
      />
    </nav>
  );
}
