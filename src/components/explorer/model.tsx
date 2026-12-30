"use client";

import { useQueryClient } from "@tanstack/react-query";
import { atom, useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import { openExplorerWindow } from "../shell/nav";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { qk, useAllItems, useMode, usePlaylistItems, usePlaylistMeta, usePlaylists } from "@/hooks/data";
import { say } from "@/lib/keys";
import type { BinEntry, Entry, Loc, Playlist, PlaylistItem, SortKey, SortState } from "@/lib/types";
import {
  binAtom,
  explorerTabsAtom,
  newTab,
  recentAtom,
  sessionAtom,
  settingsAtom,
  type TabState,
  type WinId,
} from "@/store/atoms";

/** 전체 색인(모든 플레이리스트 항목 불러오기) 사용 여부 */
export const indexAllAtom = atom(false);

export function locKey(loc: Loc) {
  return loc.kind === "playlist" ? `playlist:${loc.id}` : loc.kind;
}

export function sameLoc(a: Loc, b: Loc) {
  return locKey(a) === locKey(b);
}

const collator = new Intl.Collator("ko", { numeric: true, sensitivity: "base" });

function cmp(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === undefined || a === null || a === "") return 1;
  if (b === undefined || b === null || b === "") return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a), String(b));
}

function entryValue(e: Entry, key: SortKey, titles: Map<string, string>): unknown {
  if (e.kind === "video") {
    const it = e.item;
    switch (key) {
      case "position":
        return it.position;
      case "title":
        return it.title;
      case "channel":
        return it.channelTitle;
      case "duration":
        return it.durationSec;
      case "addedAt":
        return it.addedAt ? new Date(it.addedAt).getTime() : undefined;
      case "published":
        return it.videoPublishedAt ? new Date(it.videoPublishedAt).getTime() : undefined;
      case "views":
        return it.viewCount;
      case "location":
        return titles.get(it.playlistId);
      default:
        return it.title;
    }
  }
  if (e.kind === "playlist") {
    const p = e.playlist;
    switch (key) {
      case "count":
        return p.itemCount;
      case "privacy":
        return p.privacy;
      case "created":
        return p.publishedAt ? new Date(p.publishedAt).getTime() : undefined;
      default:
        return p.title;
    }
  }
  const b = e.bin;
  switch (key) {
    case "deletedAt":
      return b.deletedAt;
    case "location":
      return b.kind === "video" ? b.fromTitle : "";
    case "count":
      return b.kind;
    default:
      return b.kind === "video" ? b.item.title : b.playlist.title;
  }
}

export function sortEntries(entries: Entry[], sort: SortState, titles: Map<string, string>) {
  const dir = sort.dir === "asc" ? 1 : -1;
  // 폴더(플레이리스트)를 항상 위에 (Windows 동작)
  return [...entries].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "playlist" ? -1 : b.kind === "playlist" ? 1 : 0;
    const va = entryValue(a, sort.key, titles);
    const vb = entryValue(b, sort.key, titles);
    if (va === undefined || va === null || va === "") return vb === undefined || vb === null || vb === "" ? 0 : 1;
    if (vb === undefined || vb === null || vb === "") return -1;
    return cmp(va, vb) * dir;
  });
}

function matches(q: string, ...fields: (string | undefined)[]) {
  const n = q.trim().toLowerCase();
  if (!n) return true;
  const terms = n.split(/\s+/);
  const hay = fields.filter(Boolean).join(" ").toLowerCase();
  return terms.every((t) => hay.includes(t));
}

export const videoEntry = (it: PlaylistItem): Entry => ({ kind: "video", key: `v:${it.id}`, item: it });
export const playlistEntry = (p: Playlist): Entry => ({ kind: "playlist", key: `p:${p.id}`, playlist: p });
export const binEntry = (b: BinEntry): Entry => ({ kind: "bin", key: `b:${b.id}`, bin: b });

export function entryTitle(e: Entry) {
  return e.kind === "video" ? e.item.title : e.kind === "playlist" ? e.playlist.title : e.bin.kind === "video" ? e.bin.item.title : e.bin.playlist.title;
}

const fallbackTab = newTab();

export function useExplorerModel(winId: WinId) {
  const store = useStore();
  const [allTabs, setAllTabs] = useAtom(explorerTabsAtom);
  const wt = allTabs[winId];
  const tabs = useMemo(() => (wt?.tabs.length ? wt.tabs : [fallbackTab]), [wt?.tabs]);
  const activeId = wt?.activeId ?? null;
  const setTabs = useCallback(
    (upd: TabState[] | ((l: TabState[]) => TabState[])) =>
      setAllTabs((all) => {
        const cur = all[winId] ?? { tabs: [], activeId: "" };
        return { ...all, [winId]: { ...cur, tabs: typeof upd === "function" ? upd(cur.tabs) : upd } };
      }),
    [setAllTabs, winId],
  );
  const setActiveId = useCallback(
    (id: string | null) =>
      setAllTabs((all) => {
        const cur = all[winId];
        if (!cur || !id || cur.activeId === id) return all;
        return { ...all, [winId]: { ...cur, activeId: id } };
      }),
    [setAllTabs, winId],
  );
  const session = useAtomValue(sessionAtom);
  const mode = useMode();
  const [settings, setSettings] = useAtom(settingsAtom);
  const binAll = useAtomValue(binAtom);
  const bin = useMemo(() => binAll[mode] ?? [], [binAll, mode]);
  const setRecent = useSetAtom(recentAtom);
  const qc = useQueryClient();
  const [indexAll, setIndexAll] = useAtom(indexAllAtom);

  const tab = tabs.find((t) => t.id === activeId) ?? tabs[0];
  useEffect(() => {
    if (!tabs.find((t) => t.id === activeId)) setActiveId(tabs[0]?.id ?? null);
  }, [tabs, activeId, setActiveId]);

  const loc = tab.history[tab.index];

  const setTab = useCallback(
    (patch: Partial<TabState> | ((t: TabState) => Partial<TabState>)) => {
      setTabs((list) =>
        list.map((t) => (t.id === tab.id ? { ...t, ...(typeof patch === "function" ? patch(t) : patch) } : t)),
      );
    },
    [setTabs, tab.id],
  );

  const navigate = useCallback(
    (next: Loc, opts: { newTab?: boolean; newWindow?: boolean; select?: string[] } = {}) => {
      if (opts.newWindow) {
        openExplorerWindow(store, [newTab(next)]);
        return;
      }
      if (opts.newTab) {
        const t = newTab(next);
        setTabs((l) => [...l, t]);
        setActiveId(t.id);
        return;
      }
      setTab((t) => {
        if (sameLoc(t.history[t.index], next) && !opts.select) return {};
        const history = [...t.history.slice(0, t.index + 1), next].slice(-50);
        return {
          history,
          index: history.length - 1,
          sel: opts.select ?? [],
          anchor: opts.select?.[0] ?? null,
          focus: opts.select?.[0] ?? null,
          search: "",
          renaming: null,
        };
      });
    },
    [setTab, setTabs, setActiveId, store],
  );

  const go = useCallback(
    (delta: number) =>
      setTab((t) => {
        const index = Math.max(0, Math.min(t.history.length - 1, t.index + delta));
        return { index, sel: [], anchor: null, focus: null, search: "", renaming: null };
      }),
    [setTab],
  );

  /* ───── 데이터 ───── */
  const playlistsQ = usePlaylists();
  const playlists = playlistsQ.data;
  const likesId = session?.user.likesPlaylistId;
  const likesMeta = usePlaylistMeta(likesId);
  const currentId = loc.kind === "playlist" ? loc.id : undefined;
  const meta = usePlaylistMeta(currentId);
  const current = meta.playlist ?? undefined;
  const readOnly = loc.kind !== "playlist" || !!current?.readOnly;
  const itemsQ = usePlaylistItems(currentId);

  const titles = useMemo(() => {
    const m = new Map<string, string>();
    playlists?.forEach((p) => m.set(p.id, p.title));
    if (likesId) m.set(likesId, "좋아요 표시한 동영상");
    if (current) m.set(current.id, current.title);
    return m;
  }, [playlists, likesId, current]);

  // 최근 항목 기록
  useEffect(() => {
    if (!current) return;
    setRecent((r) => {
      const list = (r[mode] ?? []).filter((x) => !(x.playlistId === current.id && !x.videoId));
      return {
        ...r,
        [mode]: [
          { playlistId: current.id, title: current.title, thumbnail: current.thumbnail, at: Date.now() },
          ...list,
        ].slice(0, 30),
      };
    });
  }, [current, mode, setRecent]);

  const search = tab.search;
  const globalSearch = !!search.trim() && (loc.kind === "home" || loc.kind === "library");
  useEffect(() => {
    if (globalSearch && !indexAll) setIndexAll(true);
  }, [globalSearch, indexAll, setIndexAll]);
  const all = useAllItems(indexAll);

  const [binSort, setBinSort] = useState<SortState>({ key: "deletedAt", dir: "desc" });

  const sort: SortState =
    loc.kind === "recycle"
      ? binSort
      : loc.kind === "library" && !globalSearch
        ? settings.playlistSort
        : settings.videoSort;

  const setSort = useCallback(
    (s: SortState) => {
      if (loc.kind === "recycle") setBinSort(s);
      else if (loc.kind === "library" && !globalSearch) setSettings({ playlistSort: s });
      else setSettings({ videoSort: s });
    },
    [loc.kind, globalSearch, setSettings],
  );

  const { entries, totalCount } = useMemo(() => {
    let list: Entry[] = [];
    let total = 0;
    if (globalSearch) {
      const pls = (playlists ?? []).filter((p) => matches(search, p.title, p.description)).map(playlistEntry);
      const vids: Entry[] = [];
      all.byPlaylist.forEach((items) => {
        for (const it of items) if (matches(search, it.title, it.channelTitle)) vids.push(videoEntry(it));
      });
      list = [...pls, ...vids];
      total = list.length;
    } else if (loc.kind === "library") {
      const base = [...(playlists ?? [])];
      if (likesMeta.playlist) base.push(likesMeta.playlist);
      total = base.length;
      list = base.filter((p) => matches(search, p.title, p.description)).map(playlistEntry);
    } else if (loc.kind === "playlist") {
      const items = itemsQ.data ?? [];
      total = items.length;
      list = items.filter((it) => matches(search, it.title, it.channelTitle)).map(videoEntry);
    } else if (loc.kind === "recycle") {
      total = bin.length;
      list = bin
        .filter((b) =>
          b.kind === "video" ? matches(search, b.item.title, b.item.channelTitle, b.fromTitle) : matches(search, b.playlist.title),
        )
        .map(binEntry);
    }
    return { entries: sortEntries(list, sort, titles), totalCount: total };
  }, [globalSearch, playlists, search, all.byPlaylist, loc.kind, likesMeta.playlist, itemsQ.data, bin, sort, titles]);

  const selSet = useMemo(() => new Set(tab.sel), [tab.sel]);
  const selected = useMemo(() => entries.filter((e) => selSet.has(e.key)), [entries, selSet]);
  const selectedVideos = useMemo(
    () => selected.filter((e): e is Extract<Entry, { kind: "video" }> => e.kind === "video").map((e) => e.item),
    [selected],
  );
  const selectedPlaylists = useMemo(
    () =>
      selected.filter((e): e is Extract<Entry, { kind: "playlist" }> => e.kind === "playlist").map((e) => e.playlist),
    [selected],
  );
  const selectedBin = useMemo(
    () => selected.filter((e): e is Extract<Entry, { kind: "bin" }> => e.kind === "bin").map((e) => e.bin),
    [selected],
  );

  const setSelection = useCallback(
    (keys: string[], anchor?: string | null, focus?: string | null) =>
      setTab((t) => ({
        sel: keys,
        anchor: anchor === undefined ? t.anchor : anchor,
        focus: focus === undefined ? (keys[keys.length - 1] ?? t.focus) : focus,
      })),
    [setTab],
  );

  const locTitle =
    loc.kind === "home"
      ? say("홈", "최근 항목")
      : loc.kind === "library"
        ? "내 플레이리스트"
        : loc.kind === "recycle"
          ? "휴지통"
          : current?.title ?? (meta.isLoading ? "불러오는 중..." : "플레이리스트");

  const refresh = useCallback(() => {
    if (loc.kind === "playlist") {
      qc.invalidateQueries({ queryKey: qk.items(mode, loc.id) });
      qc.invalidateQueries({ queryKey: qk.playlist(mode, loc.id) });
    }
    qc.invalidateQueries({ queryKey: qk.playlists(mode) });
  }, [qc, loc, mode]);

  return {
    winId,
    tabs,
    tab,
    setTab,
    setTabs,
    activeId: tab.id,
    setActiveId,
    loc,
    locTitle,
    navigate,
    back: () => go(-1),
    forward: () => go(1),
    canBack: tab.index > 0,
    canForward: tab.index < tab.history.length - 1,
    up: () => {
      if (loc.kind === "playlist") navigate({ kind: "library" }, { select: current ? [`p:${current.id}`] : [] });
      else if (loc.kind !== "home") navigate({ kind: "home" });
    },
    mode,
    session,
    settings,
    setSettings,
    playlists,
    playlistsLoading: playlistsQ.isLoading,
    playlistsError: playlistsQ.error,
    likesId,
    likesPlaylist: likesMeta.playlist ?? undefined,
    current,
    currentLoading: meta.isLoading,
    currentNotFound: meta.notFound,
    readOnly,
    items: itemsQ.data,
    itemsLoading: itemsQ.isLoading && !!currentId,
    itemsFetching: itemsQ.isFetching,
    itemsError: itemsQ.error ?? meta.error,
    entries,
    totalCount,
    selected,
    selectedVideos,
    selectedPlaylists,
    selectedBin,
    selSet,
    setSelection,
    sort,
    setSort,
    search,
    setSearch: (s: string) => setTab({ search: s }),
    globalSearch,
    indexing: all.loading,
    indexProgress: { loaded: all.loaded, total: all.total },
    allItems: all.byPlaylist,
    indexAll,
    setIndexAll,
    titles,
    bin,
    refresh,
  };
}

export type ExplorerModel = ReturnType<typeof useExplorerModel>;

const ExplorerCtx = createContext<ExplorerModel | null>(null);

export function ExplorerProvider({ value, children }: { value: ExplorerModel; children: ReactNode }) {
  return <ExplorerCtx.Provider value={value}>{children}</ExplorerCtx.Provider>;
}

export function useExplorer() {
  return useContext(ExplorerCtx)!;
}
