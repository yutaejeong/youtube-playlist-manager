"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useAtomValue, useStore } from "jotai";
import { useMemo } from "react";
import { getBackend } from "@/lib/backend";
import { ApiError, friendlyError, type PlaylistInput } from "@/lib/backend/types";
import { josa, uid } from "@/lib/format";
import type { BinEntry, Playlist, PlaylistItem, VideoInfo } from "@/lib/types";
import {
  binAtom,
  progressAtom,
  sessionAtom,
  toastsAtom,
  undoStackAtom,
  type Mode,
  type UndoEntry,
} from "@/store/atoms";
import {
  getCachedItems,
  getCachedPlaylists,
  qk,
  updateItemsCache,
  updatePlaylistCache,
} from "./data";
import { pushToast } from "./ui";

type Store = ReturnType<typeof useStore>;

interface TaskCtx {
  tick: (detail?: string) => void;
  cancelled: () => boolean;
}

function isFatal(e: unknown) {
  return e instanceof ApiError && (e.status === 401 || e.reason === "quotaExceeded");
}

function toVideo(it: VideoInfo): VideoInfo {
  return {
    videoId: it.videoId,
    title: it.title,
    channelTitle: it.channelTitle,
    channelId: it.channelId,
    thumbnail: it.thumbnail,
    videoPublishedAt: it.videoPublishedAt,
    durationSec: it.durationSec,
    viewCount: it.viewCount,
    likeCount: it.likeCount,
    description: it.description,
    unavailable: it.unavailable,
  };
}

/** 현재 순서를 목표 순서로 바꾸기 위해 최소한으로 움직여야 할 항목 (LIS 바깥) */
function itemsToMove(cur: PlaylistItem[], target: PlaylistItem[]): Set<string> {
  const idx = new Map(cur.map((it, i) => [it.id, i]));
  const seq = target.map((t) => idx.get(t.id) ?? -1);
  const tails: number[] = [];
  const tailIdx: number[] = [];
  const prev: number[] = new Array(seq.length).fill(-1);
  seq.forEach((v, i) => {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < v) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = v;
    tailIdx[lo] = i;
    prev[i] = lo > 0 ? tailIdx[lo - 1] : -1;
  });
  const stable = new Set<string>();
  let k = tailIdx[tails.length - 1] ?? -1;
  while (k >= 0) {
    stable.add(target[k].id);
    k = prev[k];
  }
  return new Set(target.filter((t) => !stable.has(t.id)).map((t) => t.id));
}

export function createOps(qc: QueryClient, store: Store, mode: Mode) {
  const backend = getBackend(mode);
  const toast = (t: Parameters<typeof pushToast>[1], ms?: number) => pushToast(store, t, ms);

  const pushUndo = (e: UndoEntry) => store.set(undoStackAtom, (s) => [...s.slice(-29), e]);

  const addToBin = (entries: BinEntry[]) =>
    store.set(binAtom, (b) => ({ ...b, [mode]: [...entries, ...(b[mode] ?? [])].slice(0, 500) }));
  const removeFromBin = (ids: string[]) =>
    store.set(binAtom, (b) => ({ ...b, [mode]: (b[mode] ?? []).filter((e) => !ids.includes(e.id)) }));

  const playlistTitle = (id: string) =>
    getCachedPlaylists(qc, mode).find((p) => p.id === id)?.title ??
    qc.getQueryData<Playlist | null>(qk.playlist(mode, id))?.title ??
    "플레이리스트";

  async function runTask<T>(
    title: string,
    total: number,
    fn: (ctx: TaskCtx) => Promise<T>,
    extra: { from?: string; to?: string } = {},
  ): Promise<T> {
    const id = uid();
    store.set(progressAtom, {
      id,
      title,
      detail: "",
      done: 0,
      total,
      startedAt: Date.now(),
      cancelled: false,
      ...extra,
    });
    const ctx: TaskCtx = {
      tick: (detail) =>
        store.set(progressAtom, (p) =>
          p && p.id === id ? { ...p, done: p.done + 1, detail: detail ?? p.detail } : p,
        ),
      cancelled: () => !!store.get(progressAtom)?.cancelled,
    };
    try {
      return await fn(ctx);
    } finally {
      store.set(progressAtom, (p) => (p?.id === id ? null : p));
    }
  }

  async function ensureItems(id: string): Promise<PlaylistItem[]> {
    return qc.ensureQueryData({
      queryKey: qk.items(mode, id),
      queryFn: () => backend.listItems(id),
    });
  }

  function bumpCount(id: string, delta: number) {
    updatePlaylistCache(qc, mode, id, (p) => ({ ...p, itemCount: Math.max(0, p.itemCount + delta) }));
  }

  function refreshPlaylists() {
    // 썸네일·개수 갱신 (목록 조회 1단위)
    qc.invalidateQueries({ queryKey: qk.playlists(mode) });
  }

  /* ───────── 플레이리스트 ───────── */

  async function createPlaylist(input: PlaylistInput, opts: { undo?: boolean } = {}) {
    const p = await backend.createPlaylist(input);
    qc.setQueryData<Playlist[]>(qk.playlists(mode), (old) => (old ? [p, ...old] : [p]));
    qc.setQueryData<PlaylistItem[]>(qk.items(mode, p.id), []);
    if (opts.undo !== false) {
      pushUndo({
        label: `'${p.title}' 만들기`,
        run: async () => {
          await backend.deletePlaylist(p.id);
          qc.setQueryData<Playlist[]>(qk.playlists(mode), (old) => old?.filter((x) => x.id !== p.id));
        },
      });
    }
    return p;
  }

  async function updatePlaylist(p: Playlist, patch: Partial<PlaylistInput>, opts: { undo?: boolean } = {}) {
    const before: PlaylistInput = { title: p.title, description: p.description, privacy: p.privacy };
    const next: PlaylistInput = { ...before, ...patch };
    const updated = await backend.updatePlaylist(p.id, next);
    updatePlaylistCache(qc, mode, p.id, (old) => ({
      ...old,
      title: updated.title,
      description: updated.description,
      privacy: updated.privacy,
    }));
    qc.setQueryData<Playlist | null>(qk.playlist(mode, p.id), (old) =>
      old ? { ...old, title: updated.title, description: updated.description, privacy: updated.privacy } : old,
    );
    if (opts.undo !== false) {
      pushUndo({
        label: patch.title && patch.title !== before.title ? "이름 바꾸기" : "속성 변경",
        run: async () => {
          await updatePlaylist({ ...p, ...next }, before, { undo: false });
        },
      });
    }
    return updated;
  }

  async function deletePlaylists(ps: Playlist[], opts: { permanent?: boolean } = {}) {
    const binned: BinEntry[] = [];
    const failed: string[] = [];
    await runTask(
      `${ps.length}개 플레이리스트 삭제 중`,
      ps.length,
      async (ctx) => {
        for (const p of ps) {
          if (ctx.cancelled()) break;
          try {
            let items: PlaylistItem[] = [];
            if (!opts.permanent) items = await ensureItems(p.id);
            await backend.deletePlaylist(p.id);
            qc.setQueryData<Playlist[]>(qk.playlists(mode), (old) => old?.filter((x) => x.id !== p.id));
            qc.removeQueries({ queryKey: qk.items(mode, p.id) });
            if (!opts.permanent) {
              binned.push({
                id: uid(),
                kind: "playlist",
                deletedAt: Date.now(),
                playlist: p,
                items: items.map(toVideo),
              });
            }
          } catch (e) {
            failed.push(`${p.title}: ${friendlyError(e)}`);
            if (isFatal(e)) break;
          }
          ctx.tick(p.title);
        }
      },
    );
    if (binned.length) {
      addToBin(binned);
      pushUndo({ label: "플레이리스트 삭제", run: async () => void (await restore(binned, { silent: true })) });
    }
    report(
      opts.permanent ? `${ps.length - failed.length}개 플레이리스트를 영구 삭제했습니다.` : `${binned.length}개 플레이리스트를 휴지통으로 이동했습니다.`,
      failed,
      binned.length ? true : false,
    );
  }

  /* ───────── 동영상 ───────── */

  async function addVideos(
    targetId: string,
    videos: VideoInfo[],
    opts: { position?: number; title?: string; silent?: boolean; undo?: boolean; ctx?: TaskCtx } = {},
  ): Promise<{ inserted: PlaylistItem[]; failed: string[] }> {
    const inserted: PlaylistItem[] = [];
    const failed: string[] = [];
    const targetTitle = playlistTitle(targetId);
    const body = async (ctx: TaskCtx) => {
      for (let i = 0; i < videos.length; i++) {
        if (ctx.cancelled()) break;
        const v = videos[i];
        if (v.unavailable) {
          failed.push(`${v.title}: 사용할 수 없는 동영상이라 추가할 수 없습니다.`);
          ctx.tick(v.title);
          continue;
        }
        try {
          const pos = opts.position !== undefined ? opts.position + inserted.length : undefined;
          const item = await backend.insertItem(targetId, toVideo(v), pos);
          inserted.push(item);
          updateItemsCache(qc, mode, targetId, (list) => {
            const copy = [...list];
            const at = pos === undefined ? copy.length : Math.min(pos, copy.length);
            copy.splice(at, 0, item);
            return copy;
          });
          bumpCount(targetId, 1);
        } catch (e) {
          failed.push(`${v.title}: ${friendlyError(e)}`);
          if (isFatal(e)) break;
        }
        ctx.tick(v.title);
      }
    };
    if (opts.ctx) await body(opts.ctx);
    else
      await runTask(opts.title ?? `${videos.length}개 항목 추가 중`, videos.length, body, {
        to: targetTitle,
      });

    if (opts.undo !== false && inserted.length) {
      pushUndo({
        label: "동영상 추가",
        run: async () => {
          await removeItems(inserted, { permanent: true, silent: true, undo: false });
        },
      });
    }
    if (!opts.silent) {
      report(`${inserted.length}개 동영상을 ${josa(`'${targetTitle}'`, "으로/로")} 추가했습니다.`, failed, inserted.length > 0);
    }
    refreshPlaylists();
    return { inserted, failed };
  }

  async function removeItems(
    items: PlaylistItem[],
    opts: { permanent?: boolean; silent?: boolean; undo?: boolean; ctx?: TaskCtx; title?: string } = {},
  ): Promise<{ removed: PlaylistItem[]; failed: string[] }> {
    const removed: PlaylistItem[] = [];
    const failed: string[] = [];
    // 뒤에서부터 지워야 원래 위치 정보가 유지됨
    const sorted = [...items].sort((a, b) => b.position - a.position);
    const body = async (ctx: TaskCtx) => {
      for (const it of sorted) {
        if (ctx.cancelled()) break;
        try {
          await backend.deleteItem(it);
          removed.push(it);
          updateItemsCache(qc, mode, it.playlistId, (list) => list.filter((x) => x.id !== it.id));
          bumpCount(it.playlistId, -1);
        } catch (e) {
          failed.push(`${it.title}: ${friendlyError(e)}`);
          if (isFatal(e)) break;
        }
        ctx.tick(it.title);
      }
    };
    if (opts.ctx) await body(opts.ctx);
    else
      await runTask(opts.title ?? `${items.length}개 항목 삭제 중`, items.length, body, {
        from: items[0] ? playlistTitle(items[0].playlistId) : undefined,
      });

    if (!opts.permanent && removed.length) {
      const entries: BinEntry[] = removed.map((it) => ({
        id: uid(),
        kind: "video",
        deletedAt: Date.now(),
        item: it,
        fromTitle: playlistTitle(it.playlistId),
      }));
      addToBin(entries);
      if (opts.undo !== false) {
        pushUndo({ label: "삭제", run: async () => void (await restore(entries, { silent: true })) });
      }
    } else if (opts.undo !== false && removed.length) {
      pushUndo({
        label: "영구 삭제",
        run: async () => {
          await reinsert(removed);
        },
      });
    }
    if (!opts.silent) {
      report(
        opts.permanent
          ? `${removed.length}개 항목을 영구 삭제했습니다.`
          : `${removed.length}개 항목을 휴지통으로 이동했습니다.`,
        failed,
        removed.length > 0,
      );
    }
    refreshPlaylists();
    return { removed, failed };
  }

  /** 원래 위치로 다시 넣기 (위치 오름차순) */
  async function reinsert(items: PlaylistItem[], ctx?: TaskCtx) {
    const byPl = new Map<string, PlaylistItem[]>();
    items.forEach((it) => byPl.set(it.playlistId, [...(byPl.get(it.playlistId) ?? []), it]));
    let restored = 0;
    const failed: string[] = [];
    const exec = async (c: TaskCtx) => {
      for (const [pid, list] of Array.from(byPl.entries())) {
        list.sort((a, b) => a.position - b.position);
        for (const it of list) {
          if (c.cancelled()) return;
          try {
            const item = await backend.insertItem(pid, toVideo(it), it.position);
            updateItemsCache(qc, mode, pid, (l) => {
              const copy = [...l];
              copy.splice(Math.min(it.position, copy.length), 0, item);
              return copy;
            });
            bumpCount(pid, 1);
            restored++;
          } catch (e) {
            failed.push(`${it.title}: ${friendlyError(e)}`);
            if (isFatal(e)) return;
          }
          c.tick(it.title);
        }
      }
    };
    if (ctx) await exec(ctx);
    else await runTask(`${items.length}개 항목 복원 중`, items.length, exec);
    return { restored, failed };
  }

  async function transfer(
    items: PlaylistItem[],
    targetId: string,
    how: "copy" | "move",
    opts: { position?: number } = {},
  ) {
    const targetTitle = playlistTitle(targetId);
    const sourceTitle = items[0] ? playlistTitle(items[0].playlistId) : "";
    const ordered = [...items].sort((a, b) =>
      a.playlistId === b.playlistId ? a.position - b.position : 0,
    );
    const total = how === "move" ? ordered.length * 2 : ordered.length;
    let result = { inserted: [] as PlaylistItem[], failed: [] as string[] };
    let removed: PlaylistItem[] = [];
    await runTask(
      how === "move" ? `${items.length}개 항목 이동 중` : `${items.length}개 항목 복사 중`,
      total,
      async (ctx) => {
        result = await addVideos(targetId, ordered, {
          position: opts.position,
          silent: true,
          undo: false,
          ctx,
        });
        if (how === "move" && !ctx.cancelled()) {
          const okIds = new Set(result.inserted.map((i) => i.videoId));
          const toRemove = ordered.filter((i) => okIds.has(i.videoId));
          const r = await removeItems(toRemove, { permanent: true, silent: true, undo: false, ctx });
          removed = r.removed;
          result.failed.push(...r.failed);
        }
      },
      { from: sourceTitle, to: targetTitle },
    );
    const inserted = result.inserted;
    if (inserted.length) {
      pushUndo({
        label: how === "move" ? "이동" : "복사",
        run: async () => {
          await runTask("실행 취소 중", inserted.length + removed.length, async (ctx) => {
            await removeItems(inserted, { permanent: true, silent: true, undo: false, ctx });
            if (removed.length) await reinsert(removed, ctx);
          });
        },
      });
    }
    report(
      `${inserted.length}개 항목을 ${josa(`'${targetTitle}'`, "으로/로")} ${how === "move" ? "이동" : "복사"}했습니다.`,
      result.failed,
      inserted.length > 0,
    );
    refreshPlaylists();
    return result;
  }

  /** 목표 순서로 재정렬 (최소 이동) */
  async function applyOrder(
    playlistId: string,
    target: PlaylistItem[],
    opts: { label?: string; undo?: boolean } = {},
  ) {
    const cur = [...(getCachedItems(qc, mode, playlistId) ?? (await ensureItems(playlistId)))];
    const original = [...cur];
    const movers = itemsToMove(cur, target);
    if (movers.size === 0) {
      toast({ title: "이미 원하는 순서입니다.", kind: "info" });
      return;
    }
    const failed: string[] = [];
    let moved = 0;
    await runTask(opts.label ?? `${movers.size}개 항목 순서 변경 중`, movers.size, async (ctx) => {
      for (let i = 0; i < target.length; i++) {
        const t = target[i];
        if (!movers.has(t.id)) continue;
        if (ctx.cancelled()) break;
        const from = cur.findIndex((x) => x.id === t.id);
        const [it] = cur.splice(from, 1);
        const predId = i > 0 ? target[i - 1].id : null;
        const to = predId ? cur.findIndex((x) => x.id === predId) + 1 : 0;
        try {
          await backend.moveItem({ ...it, playlistId }, to);
          cur.splice(to, 0, it);
          moved++;
          qc.setQueryData<PlaylistItem[]>(qk.items(mode, playlistId), cur.map((x, idx) => ({ ...x, position: idx })));
        } catch (e) {
          cur.splice(from, 0, it);
          failed.push(`${it.title}: ${friendlyError(e)}`);
          if (isFatal(e) || (e instanceof ApiError && e.reason === "manualSortRequired")) break;
        }
        ctx.tick(it.title);
      }
    });
    if (moved && opts.undo !== false) {
      pushUndo({
        label: "순서 변경",
        run: async () => {
          const now = getCachedItems(qc, mode, playlistId) ?? [];
          const byId = new Map(now.map((x) => [x.id, x]));
          const back = original.map((o) => byId.get(o.id)).filter(Boolean) as PlaylistItem[];
          await applyOrder(playlistId, back, { label: "순서 되돌리는 중", undo: false });
        },
      });
    }
    if (failed.length || movers.size > 1) {
      report(`${moved}개 항목의 순서를 바꿨습니다.`, failed, moved > 0);
    }
    refreshPlaylists();
  }

  /** 드래그로 선택 항목을 index 위치로 옮기기 */
  async function moveWithin(playlistId: string, items: PlaylistItem[], index: number) {
    const cur = getCachedItems(qc, mode, playlistId) ?? [];
    const ids = new Set(items.map((i) => i.id));
    const before = cur.slice(0, index).filter((i) => !ids.has(i.id));
    const after = cur.slice(index).filter((i) => !ids.has(i.id));
    const moving = cur.filter((i) => ids.has(i.id));
    await applyOrder(playlistId, [...before, ...moving, ...after]);
  }

  /* ───────── 휴지통 ───────── */

  async function restore(entries: BinEntry[], opts: { silent?: boolean } = {}) {
    const videos = entries.filter((e): e is Extract<BinEntry, { kind: "video" }> => e.kind === "video");
    const pls = entries.filter((e): e is Extract<BinEntry, { kind: "playlist" }> => e.kind === "playlist");
    const total = videos.length + pls.reduce((n, p) => n + 1 + p.items.length, 0);
    const failed: string[] = [];
    const done: string[] = [];
    await runTask(`${entries.length}개 항목 복원 중`, total, async (ctx) => {
      const existing = new Set(getCachedPlaylists(qc, mode).map((p) => p.id));
      const restorable = videos.filter((v) => {
        if (existing.has(v.item.playlistId)) return true;
        failed.push(`${v.item.title}: 원래 플레이리스트 '${v.fromTitle}'이(가) 없습니다.`);
        ctx.tick();
        return false;
      });
      // 플레이리스트 항목이 캐시에 없다면 먼저 불러와서 위치를 맞춘다
      for (const pid of Array.from(new Set(restorable.map((v) => v.item.playlistId)))) {
        await ensureItems(pid).catch(() => {});
      }
      const r = await reinsert(
        restorable.map((v) => v.item),
        ctx,
      );
      failed.push(...r.failed);
      if (r.restored) done.push(...restorable.slice(0, r.restored).map((v) => v.id));
      for (const e of pls) {
        if (ctx.cancelled()) break;
        try {
          const p = await createPlaylist(
            { title: e.playlist.title, description: e.playlist.description, privacy: e.playlist.privacy },
            { undo: false },
          );
          ctx.tick(e.playlist.title);
          const res = await addVideos(p.id, e.items, { silent: true, undo: false, ctx });
          failed.push(...res.failed);
          done.push(e.id);
        } catch (err) {
          failed.push(`${e.playlist.title}: ${friendlyError(err)}`);
          if (isFatal(err)) break;
        }
      }
    });
    removeFromBin(done);
    if (!opts.silent || failed.length) report(`${done.length}개 항목을 복원했습니다.`, failed, done.length > 0);
    refreshPlaylists();
    return done.length;
  }

  function purge(ids: string[]) {
    removeFromBin(ids);
  }

  function emptyBin() {
    store.set(binAtom, (b) => ({ ...b, [mode]: [] }));
  }

  async function duplicatePlaylist(p: Playlist, title?: string) {
    const items = await ensureItems(p.id);
    let created: Playlist | null = null;
    const failed: string[] = [];
    await runTask(`'${p.title}' 복사 중`, items.length + 1, async (ctx) => {
      created = await createPlaylist(
        { title: title ?? `${p.title} - 복사본`, description: p.description, privacy: "private" },
        { undo: false },
      );
      ctx.tick();
      const r = await addVideos(created.id, items.filter((i) => !i.unavailable), {
        silent: true,
        undo: false,
        ctx,
      });
      failed.push(...r.failed);
    });
    if (created) {
      const c = created as Playlist;
      pushUndo({
        label: "플레이리스트 복사",
        run: async () => {
          await backend.deletePlaylist(c.id);
          qc.setQueryData<Playlist[]>(qk.playlists(mode), (old) => old?.filter((x) => x.id !== c.id));
        },
      });
      report(`'${c.title}' 플레이리스트를 만들었습니다.`, failed, true);
    }
    refreshPlaylists();
    return created as Playlist | null;
  }

  async function undo() {
    const stack = store.get(undoStackAtom);
    const last = stack[stack.length - 1];
    if (!last) {
      toast({ title: "실행 취소할 작업이 없습니다.", kind: "info" });
      return;
    }
    store.set(undoStackAtom, stack.slice(0, -1));
    store.set(toastsAtom, (l) => l.filter((t) => !t.action));
    try {
      await last.run();
      toast({ title: `실행 취소: ${last.label}`, kind: "success" });
    } catch (e) {
      toast({ title: "실행 취소하지 못했습니다.", message: friendlyError(e), kind: "error" });
    }
  }

  function report(successMsg: string, failed: string[], anySuccess: boolean) {
    if (failed.length === 0) {
      toast({
        title: successMsg,
        kind: "success",
        action: store.get(undoStackAtom).length ? { label: "실행 취소", run: () => void undo() } : undefined,
      });
    } else {
      toast(
        {
          title: anySuccess ? `${successMsg} (${failed.length}개 실패)` : "작업을 완료하지 못했습니다.",
          message: failed.slice(0, 3).join("\n") + (failed.length > 3 ? `\n외 ${failed.length - 3}개` : ""),
          kind: "error",
        },
        10000,
      );
    }
  }

  return {
    backend,
    mode,
    ensureItems,
    createPlaylist,
    updatePlaylist,
    deletePlaylists,
    addVideos,
    removeItems,
    transfer,
    applyOrder,
    moveWithin,
    restore,
    purge,
    emptyBin,
    duplicatePlaylist,
    undo,
    toast,
  };
}

export type Ops = ReturnType<typeof createOps>;

export function useOps(): Ops {
  const qc = useQueryClient();
  const store = useStore();
  const mode = useAtomValue(sessionAtom)?.mode ?? "demo";
  return useMemo(() => createOps(qc, store, mode), [qc, store, mode]);
}
