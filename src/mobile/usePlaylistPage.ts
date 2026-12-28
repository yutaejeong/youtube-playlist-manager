"use client";

import { useAtomValue, useSetAtom } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { useMode, usePlaylistItems, usePlaylistMeta } from "@/hooks/data";
import type { PlaylistItem } from "@/lib/types";
import { recentAtom, settingsAtom } from "@/store/atoms";
import { useActions } from "./actions";
import { sortVideos } from "./data";
import { useReorder } from "./gestures";
import type { MItem } from "./layers";

/** 플레이리스트 화면의 상태: 정렬, 여러 개 선택, 순서 바꾸기 */
export function usePlaylistPage(id: string) {
  const act = useActions();
  const mode = useMode();
  const meta = usePlaylistMeta(id);
  const q = usePlaylistItems(id);
  const { videoSort: sort } = useAtomValue(settingsAtom);
  const setRecent = useSetAtom(recentAtom);
  const [sel, setSel] = useState<Set<string> | null>(null);
  /** 놓은 순서를 서버 응답 전에 먼저 보여준다 */
  const [dropped, setDropped] = useState<PlaylistItem[] | null>(null);
  const playlist = meta.playlist;
  const readOnly = !!playlist?.readOnly;
  const items = useMemo(() => dropped ?? sortVideos(q.data ?? [], sort), [dropped, q.data, sort]);
  const manual = sort.key === "position" && sort.dir === "asc";
  const canReorder = manual && !readOnly && items.length > 1;

  useEffect(() => {
    if (!playlist) return;
    setRecent((r) => ({
      ...r,
      [mode]: [
        { playlistId: playlist.id, title: playlist.title, thumbnail: playlist.thumbnail, at: Date.now() },
        ...(r[mode] ?? []).filter((x) => x.videoId || x.playlistId !== playlist.id),
      ].slice(0, 30),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlist?.id, mode]);

  const handle = useReorder((from, to) => {
    const next = [...items];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    setDropped(next);
    void act.ops.moveWithin(id, [it], to > from ? to + 1 : to).finally(() => setDropped(null));
  });

  const selected = useMemo(() => (sel ? items.filter((i) => sel.has(i.id)) : []), [sel, items]);
  const toggle = (itemId: string) =>
    setSel((s) => {
      const n = new Set(s);
      if (!n.delete(itemId)) n.add(itemId);
      return n;
    });
  const pickOut = (found: PlaylistItem[], what: string) => {
    if (!found.length) return act.ops.toast({ title: `${what} 동영상이 없습니다.`, kind: "info" });
    setSel(new Set(found.map((i) => i.id)));
  };

  const toolsMenu = (): MItem[] => {
    if (!playlist) return [];
    const all = q.data ?? [];
    const out: MItem[] = [];
    if (items.length) out.push({ label: "선택", icon: "checked", run: () => setSel(new Set()) });
    if (all.length > 1) {
      const seen = new Set<string>();
      out.push({
        label: "중복 동영상 찾기",
        icon: "copy",
        run: () => pickOut(all.filter((i) => seen.has(i.videoId) || !seen.add(i.videoId)), "중복된"),
      });
      out.push({ label: "볼 수 없는 동영상 찾기", icon: "hidden", run: () => pickOut(all.filter((i) => i.unavailable), "볼 수 없는") });
      if (!readOnly) {
        if (!manual) out.push({ label: "지금 순서를 YouTube에 저장", icon: "check", section: true, run: () => void act.saveOrder(playlist, items, "지금 순서로") });
        out.push({ label: "순서 뒤집기", icon: "sort", section: manual, run: () => void act.saveOrder(playlist, [...all].reverse(), "뒤집은 순서로") });
        out.push({ label: "순서 섞기", icon: "shuffle", run: () => void act.saveOrder(playlist, [...all].sort(() => Math.random() - 0.5), "섞은 순서로") });
      }
    }
    const rest = act.playlistMenu(playlist, true);
    return [...out, ...rest];
  };

  return {
    act,
    playlist,
    notFound: meta.notFound,
    readOnly,
    items,
    loading: q.isLoading || meta.isLoading,
    error: q.error ?? meta.error,
    retry: () => void q.refetch(),
    totalSec: useMemo(() => (q.data ?? []).reduce((n, i) => n + (i.durationSec ?? 0), 0), [q.data]),
    canReorder,
    handle,
    sel,
    selected,
    startSelect: (itemId?: string) => setSel(new Set(itemId ? [itemId] : [])),
    endSelect: () => setSel(null),
    selectAll: () => setSel(new Set(items.map((i) => i.id))),
    toggle,
    toolsMenu,
    playAt: (i: number) => act.play(items, i, playlist?.title),
    removeSelected: async () => {
      if (await act.removeVideos(selected)) setSel(null);
    },
    sendSelected: async (how: "copy" | "move") => {
      if (await act.sendTo(selected, how)) setSel(null);
    },
  };
}
