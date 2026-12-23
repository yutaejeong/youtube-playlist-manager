"use client";

import { Add16Regular, Dismiss12Regular, Home16Regular } from "@fluentui/react-icons";
import { useAtomValue } from "jotai";
import { usePlaylists, useMode } from "@/hooks/data";
import { newTab, sessionAtom, type TabState } from "@/store/atoms";
import { FolderIcon, RecycleBinIcon } from "../icons";
import { WindowControls, useWin } from "../shell/Window";
import { useExplorer } from "./model";

function TabLabel({ t }: { t: TabState }) {
  const { data: playlists } = usePlaylists();
  const session = useAtomValue(sessionAtom);
  useMode();
  const loc = t.history[t.index];
  if (loc.kind === "home") return <><Home16Regular className="shrink-0 text-accent" /><span className="truncate">홈</span></>;
  if (loc.kind === "recycle") return <><RecycleBinIcon size={16} /><span className="truncate">휴지통</span></>;
  if (loc.kind === "library") return <><FolderIcon size={16} /><span className="truncate">내 플레이리스트</span></>;
  const title =
    loc.id === session?.user.likesPlaylistId
      ? "좋아요 표시한 동영상"
      : playlists?.find((p) => p.id === loc.id)?.title ?? "플레이리스트";
  return (
    <>
      <FolderIcon size={16} special={loc.id === session?.user.likesPlaylistId ? "likes" : undefined} />
      <span className="truncate">{title}</span>
    </>
  );
}

export function TitleBar() {
  const m = useExplorer();
  const win = useWin();
  const closeTab = (id: string) => {
    if (m.tabs.length === 1) {
      win.close();
      return;
    }
    const idx = m.tabs.findIndex((t) => t.id === id);
    const next = m.tabs.filter((t) => t.id !== id);
    m.setTabs(next);
    if (id === m.activeId) m.setActiveId(next[Math.max(0, idx - 1)].id);
  };
  return (
    <div
      className="flex h-10 shrink-0 items-end pl-2"
      onPointerDown={win.startDrag}
      onDoubleClick={(e) => {
        if (!(e.target as HTMLElement).closest("button")) win.toggleMax();
      }}
    >
      <div className="flex min-w-0 flex-1 items-end gap-0.5 pt-2" role="tablist">
        {m.tabs.map((t) => {
          const active = t.id === m.activeId;
          return (
            <div
              key={t.id}
              role="tab"
              aria-selected={active}
              data-no-drag
              onPointerDown={() => m.setActiveId(t.id)}
              onAuxClick={(e) => e.button === 1 && closeTab(t.id)}
              className={`group relative flex h-8 min-w-[60px] max-w-[240px] flex-1 cursor-default items-center gap-2 rounded-t-[8px] pl-3 pr-1 text-[12px] ${
                active ? "bg-[var(--tab-active)]" : "hover:bg-[var(--hover)]"
              }`}
              style={active ? { boxShadow: "0 0 0 1px var(--stroke-soft)" } : undefined}
            >
              <TabLabel t={t} />
              <span className="flex-1" />
              <button
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] opacity-70 hover:bg-[var(--hover)] hover:opacity-100"
                aria-label="탭 닫기"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => closeTab(t.id)}
              >
                <Dismiss12Regular />
              </button>
              {!active && <span className="absolute right-0 top-2 h-4 w-px bg-[var(--stroke-2)] group-hover:hidden" />}
            </div>
          );
        })}
        <button
          className="mb-1 ml-1 flex h-7 w-8 shrink-0 items-center justify-center rounded-[4px] hover:bg-[var(--hover)]"
          aria-label="새 탭"
          title="새 탭 (Ctrl+T)"
          onClick={() => {
            const t = newTab();
            m.setTabs((l) => [...l, t]);
            m.setActiveId(t.id);
          }}
        >
          <Add16Regular />
        </button>
        <div className="h-full min-w-[40px] flex-1" />
      </div>
      <div className="h-10 self-start">
        <WindowControls />
      </div>
    </div>
  );
}
