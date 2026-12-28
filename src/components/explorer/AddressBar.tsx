"use client";

import {
  ArrowClockwise16Regular,
  ArrowLeft16Regular,
  ArrowRight16Regular,
  ArrowUp16Regular,
  ChevronRight12Regular,
  Dismiss12Regular,
  Home16Regular,
  Search16Regular,
} from "@fluentui/react-icons";
import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { useContextMenu } from "@/hooks/ui";
import { extractPlaylistId, playlistUrl } from "@/lib/format";
import type { Loc } from "@/lib/types";
import { FolderIcon, RecycleBinIcon } from "../icons";
import { useExplorer } from "./model";

interface Seg {
  label: string;
  loc: Loc;
  children?: { label: string; loc: Loc; icon?: React.ReactNode }[];
}

export interface AddressBarHandle {
  focusAddress: () => void;
  focusSearch: () => void;
}

export const AddressBar = forwardRef<AddressBarHandle>(function AddressBar(_, ref) {
  const m = useExplorer();
  const menu = useContextMenu();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const addrInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const roots: Seg["children"] = [
    { label: "홈", loc: { kind: "home" }, icon: <Home16Regular /> },
    { label: "내 플레이리스트", loc: { kind: "library" }, icon: <FolderIcon size={16} /> },
    { label: "휴지통", loc: { kind: "recycle" }, icon: <RecycleBinIcon size={16} /> },
  ];
  const playlistChildren = [
    ...(m.playlists ?? []).map((p) => ({ label: p.title, loc: { kind: "playlist", id: p.id } as Loc, icon: <FolderIcon size={16} /> })),
    ...(m.likesId ? [{ label: "좋아요 표시한 동영상", loc: { kind: "playlist", id: m.likesId } as Loc, icon: <FolderIcon size={16} special="likes" /> }] : []),
  ];

  const segs: Seg[] = [];
  if (m.loc.kind === "home") segs.push({ label: "홈", loc: m.loc });
  if (m.loc.kind === "recycle") segs.push({ label: "휴지통", loc: m.loc });
  if (m.loc.kind === "library" || m.loc.kind === "playlist")
    segs.push({ label: "내 플레이리스트", loc: { kind: "library" }, children: playlistChildren });
  if (m.loc.kind === "playlist") segs.push({ label: m.locTitle, loc: m.loc });

  const startEdit = () => {
    setText(m.loc.kind === "playlist" ? playlistUrl(m.loc.id) : m.locTitle);
    setEditing(true);
    setTimeout(() => addrInput.current?.select());
  };

  useImperativeHandle(ref, () => ({
    focusAddress: startEdit,
    focusSearch: () => {
      searchInput.current?.focus();
      searchInput.current?.select();
    },
  }));

  const submit = () => {
    const t = text.trim();
    setEditing(false);
    if (!t) return;
    const pid = extractPlaylistId(t);
    if (pid) return m.navigate({ kind: "playlist", id: pid });
    const lower = t.toLowerCase();
    if (["홈", "home"].includes(lower)) return m.navigate({ kind: "home" });
    if (["휴지통", "recycle", "trash"].includes(lower)) return m.navigate({ kind: "recycle" });
    if (["내 플레이리스트", "playlists", "library"].includes(lower)) return m.navigate({ kind: "library" });
    const hit = m.playlists?.find((p) => p.title.toLowerCase() === lower);
    if (hit) return m.navigate({ kind: "playlist", id: hit.id });
    m.navigate({ kind: "library" });
    setTimeout(() => m.setSearch(t));
  };

  const openChildren = (el: HTMLElement, children: Seg["children"]) => {
    menu.openBelow(
      el,
      (children ?? []).map((c) => ({ label: c.label, icon: c.icon, onClick: () => m.navigate(c.loc) })),
      220,
    );
  };

  return (
    <div className="flex h-12 shrink-0 items-center gap-1 px-2" style={{ background: "var(--tab-active)" }}>
      <button className="icon-btn" disabled={!m.canBack} onClick={m.back} title="뒤로 (Alt+←)" aria-label="뒤로">
        <ArrowLeft16Regular />
      </button>
      <button className="icon-btn" disabled={!m.canForward} onClick={m.forward} title="앞으로 (Alt+→)" aria-label="앞으로">
        <ArrowRight16Regular />
      </button>
      <button className="icon-btn" disabled={m.loc.kind === "home"} onClick={m.up} title="위로 (Alt+↑)" aria-label="상위 폴더">
        <ArrowUp16Regular />
      </button>
      <button className="icon-btn" onClick={m.refresh} title="새로 고침 (F5)" aria-label="새로 고침">
        <ArrowClockwise16Regular style={m.itemsFetching || m.playlistsLoading ? { animation: "spin 1s linear infinite" } : undefined} />
      </button>

      <div
        className="input ml-1 flex !h-8 min-w-0 flex-1 items-center !px-1"
        onClick={(e) => {
          if (e.target === e.currentTarget) startEdit();
        }}
      >
        {editing ? (
          <input
            ref={addrInput}
            className="h-full w-full bg-transparent px-1.5 outline-none"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => setEditing(false)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") submit();
              if (e.key === "Escape") setEditing(false);
            }}
            aria-label="주소"
            placeholder="플레이리스트 URL, ID 또는 이름"
          />
        ) : (
          <>
            <span className="flex shrink-0 items-center px-1.5">
              {m.loc.kind === "home" ? (
                <Home16Regular className="text-accent" />
              ) : m.loc.kind === "recycle" ? (
                <RecycleBinIcon size={16} />
              ) : (
                <FolderIcon size={16} special={m.current?.special} />
              )}
            </span>
            <button
              className="flex h-6 w-5 shrink-0 items-center justify-center rounded-[4px] hover:bg-[var(--hover)]"
              onClick={(e) => openChildren(e.currentTarget, roots)}
              aria-label="위치 목록"
            >
              <ChevronRight12Regular />
            </button>
            {segs.map((s, i) => (
              <span key={i} className="flex min-w-0 items-center">
                <button
                  className="truncate rounded-[4px] px-1.5 py-0.5 hover:bg-[var(--hover)]"
                  onClick={() => m.navigate(s.loc)}
                >
                  {s.label}
                </button>
                {s.children && (
                  <button
                    className="flex h-6 w-5 shrink-0 items-center justify-center rounded-[4px] hover:bg-[var(--hover)]"
                    onClick={(e) => openChildren(e.currentTarget, s.children)}
                    aria-label={`${s.label} 하위 항목`}
                  >
                    <ChevronRight12Regular />
                  </button>
                )}
              </span>
            ))}
            <span className="h-full min-w-[24px] flex-1 cursor-text" onClick={startEdit} />
          </>
        )}
      </div>

      <div className="relative ml-1 hidden w-[260px] shrink-0 sm:block">
        <input
          ref={searchInput}
          className="input !h-8 !pr-8"
          placeholder={m.loc.kind === "home" || m.loc.kind === "library" ? "모든 플레이리스트 검색" : `${m.locTitle} 검색`}
          value={m.search}
          onChange={(e) => m.setSearch(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") {
              m.setSearch("");
              (e.target as HTMLInputElement).blur();
            }
            if (e.key === "Enter" || e.key === "ArrowDown") {
              ((e.target as HTMLElement).closest("[data-win]")?.querySelector("[data-content-view]") as HTMLElement | null)?.focus();
            }
          }}
          aria-label="검색"
        />
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-fg2">
          {m.search ? null : <Search16Regular />}
        </span>
        {m.search && (
          <button
            className="absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-[4px] hover:bg-[var(--hover)]"
            onClick={() => m.setSearch("")}
            aria-label="검색 지우기"
          >
            <Dismiss12Regular />
          </button>
        )}
      </div>
    </div>
  );
});
