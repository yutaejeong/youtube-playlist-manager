"use client";

import { useAtomValue } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { useAllItems, useMode, usePlaylistMeta, usePlaylists } from "@/hooks/data";
import { getQuotaUsed, subscribeQuota } from "@/lib/quota";
import type { Playlist, PlaylistItem, SortKey, SortState } from "@/lib/types";
import { binAtom, pinsAtom, recentAtom, sessionAtom, settingsAtom } from "@/store/atoms";

export const VIDEO_SORTS: [SortKey, string][] = [
  ["position", "재생목록 순서"],
  ["title", "제목"],
  ["channel", "채널"],
  ["duration", "길이"],
  ["addedAt", "추가한 날짜"],
  ["published", "게시 날짜"],
  ["views", "조회수"],
];
export const PLAYLIST_SORTS: [SortKey, string][] = [
  ["title", "이름"],
  ["count", "동영상 수"],
  ["created", "만든 날짜"],
  ["privacy", "공개 범위"],
];

const collator = new Intl.Collator("ko", { numeric: true, sensitivity: "base" });
type Val = string | number | undefined;

function sortBy<T>(list: T[], value: (x: T) => Val, dir: SortState["dir"]) {
  const d = dir === "asc" ? 1 : -1;
  return [...list].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    // 값이 없는 항목은 방향과 상관없이 맨 뒤
    if (x === undefined || x === "") return y === undefined || y === "" ? 0 : 1;
    if (y === undefined || y === "") return -1;
    return (typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y))) * d;
  });
}

const time = (iso?: string) => (iso ? new Date(iso).getTime() : undefined);

export function sortVideos(items: PlaylistItem[], sort: SortState) {
  return sortBy(
    items,
    (i): Val => {
      switch (sort.key) {
        case "title":
          return i.title;
        case "channel":
          return i.channelTitle;
        case "duration":
          return i.durationSec;
        case "addedAt":
          return time(i.addedAt);
        case "published":
          return time(i.videoPublishedAt);
        case "views":
          return i.viewCount;
        default:
          return i.position;
      }
    },
    sort.dir,
  );
}

export function sortPlaylists(list: Playlist[], sort: SortState) {
  return sortBy(
    list,
    (p): Val => {
      switch (sort.key) {
        case "count":
          return p.itemCount;
        case "created":
          return time(p.publishedAt);
        case "privacy":
          return p.privacy;
        default:
          return p.title;
      }
    },
    sort.dir,
  );
}

export const hit = (q: string, ...fields: (string | undefined)[]) => {
  const hay = fields.join(" ").toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((t) => hay.includes(t));
};

export function useLibrary() {
  const mode = useMode();
  const q = usePlaylists();
  const settings = useAtomValue(settingsAtom);
  const likesId = useAtomValue(sessionAtom)?.user.likesPlaylistId;
  const likes = usePlaylistMeta(likesId).playlist;
  const allPins = useAtomValue(pinsAtom);
  const recent = useAtomValue(recentAtom)[mode] ?? [];
  const bin = useAtomValue(binAtom)[mode] ?? [];
  const playlists = useMemo(() => sortPlaylists(q.data ?? [], settings.playlistSort), [q.data, settings.playlistSort]);
  const pinned = useMemo(
    () => (allPins[mode] ?? []).map((id) => q.data?.find((p) => p.id === id)).filter((p): p is Playlist => !!p),
    [allPins, mode, q.data],
  );
  return {
    playlists,
    likes,
    pinned,
    recentVideos: recent.filter((r) => r.videoId),
    bin,
    loading: q.isLoading,
    error: q.error,
    refetch: q.refetch,
    settings,
  };
}

/** 모든 플레이리스트에서 찾기 */
export function useSearch(query: string) {
  const q = query.trim();
  const { data: playlists } = usePlaylists();
  const all = useAllItems(!!q);
  return useMemo(() => {
    if (!q) return { playlists: [], videos: [], loading: false };
    const videos: (PlaylistItem & { playlistTitle: string })[] = [];
    for (const p of playlists ?? [])
      for (const it of all.byPlaylist.get(p.id) ?? [])
        if (hit(q, it.title, it.channelTitle)) videos.push({ ...it, playlistTitle: p.title });
    return { playlists: (playlists ?? []).filter((p) => hit(q, p.title, p.description)), videos, loading: all.loading };
  }, [q, playlists, all.byPlaylist, all.loading]);
}

export function useQuota() {
  const mode = useMode();
  const { dailyQuota } = useAtomValue(settingsAtom);
  const [used, setUsed] = useState(() => getQuotaUsed(mode));
  useEffect(() => {
    setUsed(getQuotaUsed(mode));
    return subscribeQuota((u, m) => m === mode && setUsed(u));
  }, [mode]);
  return { used, total: dailyQuota, ratio: Math.min(1, used / dailyQuota) };
}
