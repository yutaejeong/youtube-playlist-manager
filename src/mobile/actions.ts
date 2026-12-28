"use client";

import { useStore } from "jotai";
import { useMemo } from "react";
import { useMode } from "@/hooks/data";
import { useOps, type Ops } from "@/hooks/useOps";
import { resetDemoData } from "@/lib/backend/demo";
import { friendlyError, type PlaylistInput } from "@/lib/backend/types";
import { csvEscape, downloadFile, formatDuration, playlistUrl, safeFilename, videoUrl } from "@/lib/format";
import { QUOTA_COST } from "@/lib/quota";
import type { BinEntry, Playlist, PlaylistItem, SortState, VideoInfo } from "@/lib/types";
import { pinsAtom, playerAtom, sessionAtom, settingsAtom, type Mode } from "@/store/atoms";
import { PLAYLIST_SORTS, VIDEO_SORTS } from "./data";
import { ask, type MItem, type Store } from "./layers";
import { createNav, playerExpandedAtom } from "./nav";

/** 화면과 상관없는 앱 동작 전부. 물어볼 것이 있으면 ask()로 각 디자인의 시트·대화 상자를 띄운다 */
function createActions(store: Store, ops: Ops, mode: Mode) {
  const nav = createNav(store);
  const fail = (title: string) => (e: unknown) => ops.toast({ title, message: friendlyError(e), kind: "error" });
  const isReadOnly = (playlistId: string) => playlistId === store.get(sessionAtom)?.user.likesPlaylistId;

  function play(videos: (VideoInfo | PlaylistItem)[], start = 0, sourceTitle?: string) {
    const list = videos.filter((v) => !v.unavailable);
    if (!list.length) return ops.toast({ title: "재생할 수 있는 동영상이 없습니다.", kind: "info" });
    store.set(playerAtom, {
      queue: list.map((v) => ({ videoId: v.videoId, title: v.title, channelTitle: v.channelTitle, thumbnail: v.thumbnail })),
      index: Math.max(0, list.indexOf(videos[start])),
      sourceTitle,
    });
    store.set(playerExpandedAtom, true);
  }

  async function playPlaylist(p: Playlist, shuffle = false) {
    try {
      const items = await ops.ensureItems(p.id);
      play(shuffle ? [...items].sort(() => Math.random() - 0.5) : items, 0, p.title);
    } catch (e) {
      fail("플레이리스트를 불러오지 못했습니다.")(e);
    }
  }

  function playNext(item: PlaylistItem) {
    const q = { videoId: item.videoId, title: item.title, channelTitle: item.channelTitle, thumbnail: item.thumbnail };
    store.set(playerAtom, (p) => (p ? { ...p, queue: [...p.queue.slice(0, p.index + 1), q, ...p.queue.slice(p.index + 1)] } : p));
    ops.toast({ title: "다음에 재생합니다.", kind: "success" }, 2500);
  }

  async function share(title: string, url: string) {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // 사용자가 공유 창을 닫음
      }
      return;
    }
    await navigator.clipboard?.writeText(url).catch(() => {});
    ops.toast({ title: "링크를 복사했습니다.", kind: "success" }, 2500);
  }

  async function newPlaylist() {
    const input = await ask<PlaylistInput>(store, {
      type: "form",
      title: "새 플레이리스트",
      ok: "만들기",
      initial: { title: "", description: "", privacy: "private" },
    });
    if (!input) return null;
    try {
      const p = await ops.createPlaylist(input);
      ops.toast({ title: `'${p.title}' 플레이리스트를 만들었습니다.`, kind: "success" });
      return p;
    } catch (e) {
      fail("플레이리스트를 만들지 못했습니다.")(e);
      return null;
    }
  }

  async function editPlaylist(p: Playlist) {
    const input = await ask<PlaylistInput>(store, {
      type: "form",
      title: "플레이리스트 편집",
      ok: "저장",
      initial: { title: p.title, description: p.description, privacy: p.privacy },
    });
    if (!input) return;
    await ops
      .updatePlaylist(p, input)
      .then(() => ops.toast({ title: "저장했습니다.", kind: "success" }))
      .catch(fail("저장하지 못했습니다."));
  }

  async function deletePlaylist(p: Playlist) {
    const ok = await ask<boolean>(store, {
      type: "confirm",
      title: `'${p.title}' 삭제`,
      message: "YouTube에서 삭제하고 휴지통으로 옮깁니다. 휴지통에서 언제든 복원할 수 있습니다.",
      ok: "삭제",
      danger: true,
    });
    if (!ok) return;
    nav.drop(p.id);
    await ops.deletePlaylists([p]);
  }

  /** 이미 있는 동영상이면 어떻게 할지 묻고 넣는다 */
  async function put(targetId: string, videos: (VideoInfo | PlaylistItem)[], how: "copy" | "move" | "add") {
    const existing = new Set((await ops.ensureItems(targetId).catch(() => [] as PlaylistItem[])).map((i) => i.videoId));
    const dups = videos.filter((v) => existing.has(v.videoId)).length;
    let list = videos;
    if (dups) {
      const fresh = videos.length - dups;
      const r = await ask<string>(store, {
        type: "choose",
        title: "이미 있는 동영상",
        message: `${videos.length}개 중 ${dups}개는 이 플레이리스트에 이미 있습니다.`,
        options: [
          ...(fresh ? [{ label: `중복 빼고 ${fresh}개만 추가`, value: "skip" }] : []),
          { label: "그래도 모두 추가", value: "all" },
        ],
      });
      if (!r) return false;
      if (r === "skip") list = videos.filter((v) => !existing.has(v.videoId));
    }
    if (how === "add") await ops.addVideos(targetId, list);
    else await ops.transfer(list as PlaylistItem[], targetId, how);
    return true;
  }

  async function sendTo(items: PlaylistItem[], how: "copy" | "move") {
    const usable = items.filter((i) => !i.unavailable);
    if (!usable.length) {
      ops.toast({ title: "사용할 수 없는 동영상은 옮길 수 없습니다.", kind: "info" });
      return false;
    }
    const target = await ask<string>(store, {
      type: "pick",
      title: how === "move" ? "이동할 플레이리스트" : "추가할 플레이리스트",
      excludeId: usable[0].playlistId,
    });
    return target ? put(target, usable, how) : false;
  }

  async function addByUrl(p: Playlist) {
    const ids = await ask<string[]>(store, { type: "urls", target: p.title });
    if (!ids?.length) return;
    try {
      const infos = await ops.backend.lookupVideos(ids);
      if (!infos.length) return ops.toast({ title: "동영상을 찾을 수 없습니다.", kind: "error" });
      if (infos.length < ids.length) ops.toast({ title: `${ids.length - infos.length}개 동영상은 찾을 수 없어 제외했습니다.`, kind: "info" });
      await put(p.id, infos, "add");
    } catch (e) {
      fail("동영상을 추가하지 못했습니다.")(e);
    }
  }

  async function removeVideos(items: PlaylistItem[]) {
    if (!items.length) return false;
    if (store.get(settingsAtom).confirmDelete) {
      const ok = await ask<boolean>(store, {
        type: "confirm",
        title: items.length === 1 ? "동영상을 삭제할까요?" : `동영상 ${items.length}개를 삭제할까요?`,
        message: "플레이리스트에서 빼고 휴지통으로 옮깁니다.",
        ok: "삭제",
        danger: true,
      });
      if (!ok) return false;
    }
    await ops.removeItems(items);
    return true;
  }

  function togglePin(p: Playlist) {
    store.set(pinsAtom, (all) => {
      const list = all[mode] ?? [];
      return { ...all, [mode]: list.includes(p.id) ? list.filter((x) => x !== p.id) : [...list, p.id] };
    });
  }

  async function saveOrder(p: Playlist, target: PlaylistItem[], label: string) {
    const all = await ops.ensureItems(p.id);
    const changed = target.filter((t, i) => all[i]?.id !== t.id).length;
    if (!changed) return ops.toast({ title: "이미 원하는 순서입니다.", kind: "info" });
    const cost = Math.min(changed, all.length - 1) * QUOTA_COST.write;
    const ok = await ask<boolean>(store, {
      type: "confirm",
      title: `${label} 저장할까요?`,
      message: `YouTube의 실제 재생 순서를 바꿉니다. 최대 ${changed}개 항목을 옮기며 API 할당량을 약 ${cost.toLocaleString()}단위까지 씁니다.`,
      ok: "저장",
    });
    if (!ok) return;
    await ops.applyOrder(p.id, target);
    store.set(settingsAtom, { videoSort: { key: "position", dir: "asc" } });
  }

  async function exportPlaylist(p: Playlist) {
    const format = await ask<string>(store, {
      type: "choose",
      title: "내보내기",
      message: `'${p.title}'을 어떤 형식으로 저장할까요?`,
      options: [
        { label: "CSV (엑셀)", value: "csv" },
        { label: "JSON", value: "json" },
        { label: "링크 목록 (TXT)", value: "txt" },
      ],
    });
    if (!format) return;
    try {
      const items = await ops.ensureItems(p.id);
      const name = safeFilename(p.title);
      if (format === "json") downloadFile(`${name}.json`, JSON.stringify({ playlist: p, items }, null, 2), "application/json");
      else if (format === "txt") downloadFile(`${name}.txt`, items.map((i) => videoUrl(i.videoId)).join("\n"), "text/plain");
      else {
        const rows = [
          ["순서", "제목", "채널", "길이", "조회수", "추가한 날짜", "URL"],
          ...items.map((i) => [i.position + 1, i.title, i.channelTitle, formatDuration(i.durationSec), i.viewCount ?? "", i.addedAt?.slice(0, 10) ?? "", videoUrl(i.videoId)]),
        ];
        downloadFile(`${name}.csv`, "\uFEFF" + rows.map((r) => r.map(csvEscape).join(",")).join("\r\n"), "text/csv;charset=utf-8");
      }
    } catch (e) {
      fail("내보내지 못했습니다.")(e);
    }
  }

  async function emptyBin(count: number) {
    const ok = await ask<boolean>(store, {
      type: "confirm",
      title: "휴지통을 비울까요?",
      message: `${count}개 항목의 기록을 지웁니다. 비운 뒤에는 복원할 수 없습니다.`,
      ok: "비우기",
      danger: true,
    });
    if (ok) ops.emptyBin();
  }

  async function resetDemo() {
    const ok = await ask<boolean>(store, {
      type: "confirm",
      title: "데모 데이터를 초기화할까요?",
      message: "샘플 플레이리스트가 처음 상태로 돌아갑니다.",
      ok: "초기화",
      danger: true,
    });
    if (!ok) return;
    resetDemoData();
    window.location.reload();
  }

  /* ───────── 메뉴 ───────── */

  function playlistMenu(p: Playlist, inside = false): MItem[] {
    const pinned = (store.get(pinsAtom)[mode] ?? []).includes(p.id);
    const items: MItem[] = [];
    if (!inside)
      items.push(
        { label: "재생", icon: "play", run: () => void playPlaylist(p) },
        { label: "셔플 재생", icon: "shuffle", run: () => void playPlaylist(p, true) },
      );
    if (!p.readOnly) items.push({ label: pinned ? "즐겨찾기에서 빼기" : "즐겨찾기에 고정", icon: pinned ? "unpin" : "pin", section: true, run: () => togglePin(p) });
    if (!p.readOnly)
      items.push(
        { label: "편집", icon: "edit", run: () => void editPlaylist(p) },
        { label: "URL로 동영상 추가", icon: "link", run: () => void addByUrl(p) },
      );
    items.push(
      { label: "사본 만들기", icon: "copy", run: () => void ops.duplicatePlaylist(p).catch(fail("사본을 만들지 못했습니다.")) },
      { label: "공유", icon: "share", section: true, run: () => void share(p.title, playlistUrl(p.id)) },
      { label: "YouTube에서 열기", icon: "open", run: () => void window.open(playlistUrl(p.id), "_blank", "noopener") },
      { label: "내보내기", icon: "exportFile", run: () => void exportPlaylist(p) },
    );
    if (!p.readOnly) items.push({ label: "삭제", icon: "trash", danger: true, section: true, run: () => void deletePlaylist(p) });
    return items;
  }

  function videoMenu(it: PlaylistItem, o: { readOnly?: boolean; playlistTitle?: string; reorder?: boolean; count?: number; play: () => void; select?: () => void }): MItem[] {
    const ro = o.readOnly || isReadOnly(it.playlistId);
    const items: MItem[] = [];
    if (!it.unavailable) items.push({ label: "재생", icon: "play", run: o.play });
    if (!it.unavailable && store.get(playerAtom)) items.push({ label: "다음에 재생", icon: "queue", run: () => playNext(it) });
    if (o.select) items.push({ label: "선택", icon: "checked", run: o.select });
    if (!it.unavailable) {
      items.push({ label: "다른 플레이리스트에 추가", icon: "folderAdd", section: true, run: () => void sendTo([it], "copy") });
      if (!ro) items.push({ label: "이동", icon: "move", run: () => void sendTo([it], "move") });
    }
    if (o.reorder && !ro) {
      if (it.position > 0) items.push({ label: "맨 위로 옮기기", icon: "sort", run: () => void ops.moveWithin(it.playlistId, [it], 0) });
      if (it.position < (o.count ?? 0) - 1) items.push({ label: "맨 아래로 옮기기", icon: "sort", run: () => void ops.moveWithin(it.playlistId, [it], o.count!) });
    }
    if (!it.unavailable)
      items.push(
        { label: "공유", icon: "share", section: true, run: () => void share(it.title, videoUrl(it.videoId)) },
        { label: "YouTube에서 열기", icon: "open", run: () => void window.open(videoUrl(it.videoId), "_blank", "noopener") },
      );
    items.push({ label: "정보", icon: "info", run: () => void ask(store, { type: "video", item: it, playlistTitle: o.playlistTitle }) });
    if (!ro) items.push({ label: "플레이리스트에서 삭제", icon: "trash", danger: true, section: true, run: () => void removeVideos([it]) });
    return items;
  }

  function sortMenu(which: "videoSort" | "playlistSort"): MItem[] {
    const cur: SortState = store.get(settingsAtom)[which];
    const set = (s: SortState) => store.set(settingsAtom, { [which]: s });
    return [
      ...(which === "videoSort" ? VIDEO_SORTS : PLAYLIST_SORTS).map(([key, label]) => ({
        label,
        checked: cur.key === key,
        run: () => set({ key, dir: cur.key === key ? cur.dir : "asc" }),
      })),
      { label: "오름차순", checked: cur.dir === "asc", section: true, run: () => set({ ...cur, dir: "asc" }) },
      { label: "내림차순", checked: cur.dir === "desc", run: () => set({ ...cur, dir: "desc" }) },
    ];
  }

  return {
    ops,
    nav,
    play,
    playPlaylist,
    share,
    newPlaylist,
    editPlaylist,
    deletePlaylist,
    sendTo,
    addByUrl,
    removeVideos,
    togglePin,
    saveOrder,
    emptyBin,
    resetDemo,
    playlistMenu,
    videoMenu,
    sortMenu,
    restore: (e: BinEntry[]) => void ops.restore(e),
    menu: (el: Element | null, items: MItem[], extra: { title?: string; subtitle?: string; thumb?: string; preview?: boolean } = {}) =>
      void ask(store, { type: "menu", items, anchor: el?.getBoundingClientRect() ?? null, ...extra }),
  };
}

export type Actions = ReturnType<typeof createActions>;

export function useActions(): Actions {
  const store = useStore();
  const ops = useOps();
  const mode = useMode();
  return useMemo(() => createActions(store, ops, mode), [store, ops, mode]);
}
