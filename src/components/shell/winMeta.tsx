"use client";

import { Home16Regular } from "@fluentui/react-icons";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";
import { usePlaylists } from "@/hooks/data";
import { say } from "@/lib/keys";
import type { Loc } from "@/lib/types";
import { explorerTabsAtom, playerAtom, sessionAtom, windowsAtom, type WinId } from "@/store/atoms";
import { AppIcon, FolderIcon, PlayerAppIcon, RecycleBinIcon } from "../icons";

/** 위치(홈/플레이리스트/휴지통...)의 표시 이름과 아이콘 */
export function useLocLabel(loc: Loc | undefined): { title: string; icon: ReactNode } {
  const { data: playlists } = usePlaylists();
  const session = useAtomValue(sessionAtom);
  if (!loc || loc.kind === "home") return { title: say("홈", "최근 항목"), icon: <Home16Regular className="shrink-0 text-accent" /> };
  if (loc.kind === "recycle") return { title: "휴지통", icon: <RecycleBinIcon size={16} /> };
  if (loc.kind === "library") return { title: "내 플레이리스트", icon: <FolderIcon size={16} /> };
  const likes = loc.id === session?.user.likesPlaylistId;
  return {
    title: likes ? "좋아요 표시한 동영상" : (playlists?.find((p) => p.id === loc.id)?.title ?? "플레이리스트"),
    icon: <FolderIcon size={16} special={likes ? "likes" : undefined} />,
  };
}

/** 작업 표시줄·스냅 지원에 쓰는 창 제목 */
export function useWindowMeta(id: WinId) {
  const win = useAtomValue(windowsAtom)[id];
  const wt = useAtomValue(explorerTabsAtom)[id];
  const player = useAtomValue(playerAtom);
  const tab = wt?.tabs.find((t) => t.id === wt.activeId) ?? wt?.tabs[0];
  const loc = useLocLabel(tab?.history[tab.index]);
  if (win?.kind === "player") {
    const now = player?.queue[player.index];
    return { title: now ? now.title : "미디어 플레이어", app: "미디어 플레이어", icon: <PlayerAppIcon size={20} />, tabs: 0 };
  }
  return { title: loc.title, app: "YouTube 탐색기", icon: <AppIcon size={20} />, tabs: wt?.tabs.length ?? 0 };
}
