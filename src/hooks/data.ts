"use client";

import { useQueries, useQuery, type QueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { getBackend } from "@/lib/backend";
import type { Playlist, PlaylistItem } from "@/lib/types";
import { sessionAtom, type Mode } from "@/store/atoms";

export const qk = {
  playlists: (mode: Mode) => ["playlists", mode] as const,
  items: (mode: Mode, id: string) => ["items", mode, id] as const,
  playlist: (mode: Mode, id: string) => ["playlist", mode, id] as const,
};

export function useMode(): Mode {
  return useAtomValue(sessionAtom)?.mode ?? "demo";
}

export function useBackend() {
  return getBackend(useMode());
}

export function usePlaylists() {
  const mode = useMode();
  return useQuery({
    queryKey: qk.playlists(mode),
    queryFn: () => getBackend(mode).listPlaylists(),
    staleTime: 5 * 60_000,
  });
}

/** 내 플레이리스트 목록에 없으면(좋아요, 다른 채널의 공개 플레이리스트) 따로 조회 */
export function usePlaylistMeta(id: string | undefined) {
  const mode = useMode();
  const { data: list, isLoading: listLoading } = usePlaylists();
  const inList = id ? list?.find((p) => p.id === id) : undefined;
  const q = useQuery({
    queryKey: qk.playlist(mode, id ?? ""),
    queryFn: () => getBackend(mode).getPlaylist(id!),
    enabled: !!id && !listLoading && !inList,
    staleTime: 10 * 60_000,
  });
  return {
    playlist: inList ?? q.data ?? undefined,
    isLoading: listLoading || (!inList && q.isLoading),
    notFound: !listLoading && !inList && q.isFetched && !q.data,
    error: q.error,
  };
}

export function usePlaylistItems(id: string | undefined, enabled = true) {
  const mode = useMode();
  return useQuery({
    queryKey: qk.items(mode, id ?? ""),
    queryFn: () => getBackend(mode).listItems(id!),
    enabled: !!id && enabled,
    staleTime: 5 * 60_000,
  });
}

/** 모든 플레이리스트의 항목 (전체 검색, '포함된 플레이리스트' 표시에 사용) */
export function useAllItems(enabled: boolean) {
  const mode = useMode();
  const { data: playlists } = usePlaylists();
  const results = useQueries({
    queries: (playlists ?? []).map((p) => ({
      queryKey: qk.items(mode, p.id),
      queryFn: () => getBackend(mode).listItems(p.id),
      enabled,
      staleTime: 5 * 60_000,
    })),
  });
  const loaded = results.filter((r) => r.data).length;
  const dataKey = results.map((r) => r.dataUpdatedAt).join(",");
  const byPlaylist = useMemo(() => {
    const m = new Map<string, PlaylistItem[]>();
    (playlists ?? []).forEach((p, i) => {
      const d = results[i]?.data;
      if (d) m.set(p.id, d);
    });
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlists, dataKey]);
  return {
    byPlaylist,
    loaded,
    total: playlists?.length ?? 0,
    loading: enabled && loaded < (playlists?.length ?? 0),
  };
}

/* ───────────── 캐시 갱신 도우미 ───────────── */

function renumber(items: PlaylistItem[]) {
  return items.map((it, i) => (it.position === i ? it : { ...it, position: i }));
}

export function updateItemsCache(
  qc: QueryClient,
  mode: Mode,
  playlistId: string,
  fn: (items: PlaylistItem[]) => PlaylistItem[],
) {
  qc.setQueryData<PlaylistItem[]>(qk.items(mode, playlistId), (old) => (old ? renumber(fn(old)) : old));
}

export function updatePlaylistCache(
  qc: QueryClient,
  mode: Mode,
  id: string,
  fn: (p: Playlist) => Playlist,
) {
  qc.setQueryData<Playlist[]>(qk.playlists(mode), (old) => old?.map((p) => (p.id === id ? fn(p) : p)));
}

export function getCachedItems(qc: QueryClient, mode: Mode, id: string) {
  return qc.getQueryData<PlaylistItem[]>(qk.items(mode, id));
}

export function getCachedPlaylists(qc: QueryClient, mode: Mode) {
  return qc.getQueryData<Playlist[]>(qk.playlists(mode)) ?? [];
}
