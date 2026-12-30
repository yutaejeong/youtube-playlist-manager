"use client";

import { useState, type ReactNode } from "react";
import type { Commands } from "@/components/explorer/commands";
import { sameLoc, useExplorer } from "@/components/explorer/model";
import { useDropTarget, usePlaylistMenu } from "@/components/explorer/NavPane";
import { Spinner } from "@/components/icons";
import type { Loc, Playlist } from "@/lib/types";
import { Icon } from "./icons";

function Row({ cmd, loc, label, icon, playlist, right, onContext }: { cmd: Commands; loc: Loc; label: string; icon: Parameters<typeof Icon>[0]["n"]; playlist?: Playlist; right?: ReactNode; onContext?: (e: React.MouseEvent) => void }) {
  const m = useExplorer();
  const drop = useDropTarget(cmd, playlist);
  return (
    <button
      className="side-row"
      aria-current={sameLoc(m.loc, loc) ? "page" : undefined}
      data-over={drop.over || undefined}
      title={label}
      onClick={(e) => !e.ctrlKey && m.navigate(loc, { newTab: e.metaKey })}
      onAuxClick={(e) => e.button === 1 && m.navigate(loc, { newTab: true })}
      onContextMenu={(e) => {
        e.preventDefault();
        onContext?.(e);
      }}
      {...drop.props}
    >
      <Icon n={icon} size={17} />
      <span>{label}</span>
      {right}
    </button>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section data-open={open || undefined}>
      <h2>
        <button aria-expanded={open} onClick={() => setOpen(!open)}>
          {title}
          <Icon n="chevron" size={10} />
        </button>
      </h2>
      {open && children}
    </section>
  );
}

export function Sidebar({ cmd }: { cmd: Commands }) {
  const m = useExplorer();
  const menu = usePlaylistMenu(cmd);
  const pinned = cmd.myPins.map((id) => m.playlists?.find((p) => p.id === id) ?? (id === m.likesId ? m.likesPlaylist : undefined)).filter((p): p is Playlist => !!p);
  const row = (p: Playlist, key: string) => (
    <Row key={key} cmd={cmd} loc={{ kind: "playlist", id: p.id }} label={p.title} playlist={p} icon={p.special === "likes" ? "heart" : "folder"} onContext={(e) => menu(e, p)} />
  );
  return (
    <nav className="sidebar scroll" aria-label="사이드바">
      <Section title="즐겨찾기">
        <Row cmd={cmd} loc={{ kind: "home" }} label="최근 항목" icon="history" />
        {pinned.map((p) => row(p, `pin-${p.id}`))}
      </Section>
      <Section title="플레이리스트">
        <Row cmd={cmd} loc={{ kind: "library" }} label="내 플레이리스트" icon="library" right={m.playlistsLoading ? <Spinner size={12} /> : <small>{m.playlists?.length ?? ""}</small>} />
        {(m.playlists ?? []).map((p) => row(p, p.id))}
        {m.likesId && <Row cmd={cmd} loc={{ kind: "playlist", id: m.likesId }} label="좋아요 표시한 동영상" icon="heart" onContext={(e) => m.likesPlaylist && menu(e, m.likesPlaylist)} />}
      </Section>
      <Section title="위치">
        <Row cmd={cmd} loc={{ kind: "recycle" }} label="휴지통" icon="trash" right={m.bin.length ? <small>{m.bin.length}</small> : null} />
      </Section>
    </nav>
  );
}
