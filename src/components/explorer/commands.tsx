"use client";

import {
  Add20Regular,
  ArrowClockwise20Regular,
  ArrowDownload20Regular,
  ArrowShuffle20Regular,
  ArrowSort20Regular,
  ArrowUndo20Regular,
  ClipboardPaste20Regular,
  Copy20Regular,
  CopySelect20Regular,
  Cut20Regular,
  Delete20Regular,
  DeleteDismiss20Regular,
  DocumentCopy20Regular,
  EyeOff20Regular,
  FolderAdd20Regular,
  FolderOpen20Regular,
  Info20Regular,
  Link20Regular,
  Open20Regular,
  Pin20Regular,
  PinOff20Regular,
  Play20Regular,
  Rename20Regular,
  SelectAllOff20Regular,
  SelectAllOn20Regular,
  Share20Regular,
  TabAdd20Regular,
  WindowNew20Regular,
  ArrowMove20Regular,
  ArrowUndo16Regular,
} from "@fluentui/react-icons";
import { useAtom, useSetAtom } from "jotai";
import { useCallback, useMemo } from "react";
import { useContextMenu, useDialog } from "@/hooks/ui";
import { useOps } from "@/hooks/useOps";
import {
  csvEscape,
  downloadFile,
  extractVideoIds,
  formatDuration,
  josa,
  playlistUrl,
  safeFilename,
  videoUrl,
} from "@/lib/format";
import type { Entry, Playlist, PlaylistItem, SortKey, VideoInfo, ViewMode } from "@/lib/types";
import {
  clipboardAtom,
  pinsAtom,
  playerAtom,
  windowsAtom,
  type MenuItem,
  focusedWinAtom,
} from "@/store/atoms";
import { ConfirmDialog } from "../shell/Dialog";
import {
  AddUrlsDialog,
  DuplicateDialog,
  NewPlaylistDialog,
  PickPlaylistDialog,
  PlaylistPropertiesDialog,
  VideoPropertiesDialog,
} from "./dialogs";
import { useExplorer, type ExplorerModel } from "./model";
import { isMac, say } from "@/lib/keys";
import { QUOTA_COST } from "@/lib/quota";

let lastSystemClipboardText = "";

export const VIEW_LABELS: Record<ViewMode, string> = {
  large: "큰 아이콘",
  medium: "보통 아이콘",
  tiles: "타일",
  details: "자세히",
};

export const SORT_LABELS: Partial<Record<SortKey, string>> = {
  position: "재생목록 순서",
  title: "이름",
  channel: "채널",
  duration: "길이",
  addedAt: "추가한 날짜",
  published: "게시 날짜",
  views: "조회수",
  count: "동영상 수",
  privacy: "공개 범위",
  created: "만든 날짜",
  deletedAt: "삭제한 날짜",
  location: "위치",
};

export function sortKeysFor(m: ExplorerModel): SortKey[] {
  if (m.loc.kind === "recycle") return ["title", "location", "deletedAt"];
  if (m.loc.kind === "library" && !m.globalSearch) return ["title", "count", "privacy", "created"];
  const keys: SortKey[] = ["position", "title", "channel", "duration", "addedAt", "published", "views"];
  if (m.globalSearch) return keys.filter((k) => k !== "position").concat("location");
  return keys;
}

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function useCommands() {
  const m = useExplorer();
  const ops = useOps();
  const dialog = useDialog();
  const menu = useContextMenu();

  const [clipboard, setClipboard] = useAtom(clipboardAtom);
  const [pins, setPins] = useAtom(pinsAtom);
  const setPlayer = useSetAtom(playerAtom);
  const setWins = useSetAtom(windowsAtom);
  const setFocusedWin = useSetAtom(focusedWinAtom);
  const myPins = useMemo(() => pins[m.mode] ?? [], [pins, m.mode]);
  const settings = m.settings;

  const writablePlaylists = useMemo(() => (m.playlists ?? []).filter((p) => !p.readOnly), [m.playlists]);

  /* ───────── 기본 동작 ───────── */

  const play = useCallback(
    (videos: PlaylistItem[], startIndex = 0, sourceTitle?: string) => {
      const playable = videos.filter((v) => !v.unavailable);
      if (!playable.length) {
        ops.toast({ title: "재생할 수 있는 동영상이 없습니다.", kind: "info" });
        return;
      }
      const start = Math.max(0, playable.indexOf(videos[startIndex]));
      setPlayer({
        queue: playable.map((v) => ({ videoId: v.videoId, title: v.title, channelTitle: v.channelTitle, thumbnail: v.thumbnail })),
        index: start,
        sourceTitle,
      });
      setWins((w) => {
        const top = Math.max(...Object.values(w).map((x) => x.z));
        return { ...w, player: { ...w.player, open: true, min: false, z: top + 1 } };
      });
      setFocusedWin("player");
    },
    [ops, setPlayer, setWins, setFocusedWin],
  );

  const open = useCallback(
    (entry?: Entry, opts: { newTab?: boolean; newWindow?: boolean } = {}) => {
      const e = entry ?? m.selected[0];
      if (!e) return;
      if (e.kind === "playlist") m.navigate({ kind: "playlist", id: e.playlist.id }, opts);
      else if (e.kind === "video") {
        const vids = m.entries.filter((x): x is Extract<Entry, { kind: "video" }> => x.kind === "video").map((x) => x.item);
        if (m.selectedVideos.length > 1 && m.selectedVideos.includes(e.item)) {
          play(m.selectedVideos, m.selectedVideos.indexOf(e.item), m.locTitle);
        } else {
          play(vids, vids.indexOf(e.item), m.locTitle);
        }
      }
    },
    [m, play],
  );

  const openInYouTube = useCallback(
    (entries: Entry[] = m.selected) => {
      entries.slice(0, 10).forEach((e) => {
        if (e.kind === "video") window.open(videoUrl(e.item.videoId, e.item.playlistId), "_blank", "noopener");
        if (e.kind === "playlist") window.open(playlistUrl(e.playlist.id), "_blank", "noopener");
      });
    },
    [m.selected],
  );

  const linksFor = (entries: Entry[]) =>
    entries
      .map((e) => (e.kind === "video" ? videoUrl(e.item.videoId) : e.kind === "playlist" ? playlistUrl(e.playlist.id) : ""))
      .filter(Boolean)
      .join("\n");

  const writeSystemClipboard = (text: string) => {
    lastSystemClipboardText = text;
    navigator.clipboard?.writeText(text).catch(() => {});
  };

  const share = useCallback(
    (entries: Entry[] = m.selected) => {
      const text = entries.length ? linksFor(entries) : m.current ? playlistUrl(m.current.id) : "";
      if (!text) return;
      writeSystemClipboard(text);
      ops.toast({
        title: "링크를 복사했습니다.",
        message: entries.length > 1 ? `${entries.length}개 항목의 링크` : text,
        kind: "success",
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m.selected, m.current, ops],
  );

  const copyCut = useCallback(
    (mode: "copy" | "cut") => {
      if (mode === "cut" && (m.readOnly || m.globalSearch) && m.loc.kind !== "library") {
        if (m.selectedVideos.length) {
          ops.toast({ title: "읽기 전용 폴더의 항목은 잘라낼 수 없습니다. 복사를 사용하세요.", kind: "info" });
          return;
        }
      }
      if (m.selectedVideos.length) {
        const sourceId = m.selectedVideos[0].playlistId;
        setClipboard({ mode, kind: "videos", items: m.selectedVideos, sourceId });
        writeSystemClipboard(linksFor(m.selected.filter((e) => e.kind === "video")));
        ops.toast({ title: `${m.selectedVideos.length}개 항목을 ${mode === "cut" ? "잘라냈습니다" : "복사했습니다"}.`, message: say("붙여넣을 플레이리스트에서 Ctrl+V를 누르세요.", "붙여넣을 플레이리스트에서 ⌘V를 누르세요."), kind: "info" }, 3000);
      } else if (m.selectedPlaylists.length) {
        if (mode === "cut") {
          ops.toast({ title: "플레이리스트는 잘라낼 수 없습니다. 복사 후 붙여넣으면 사본이나 병합이 됩니다.", kind: "info" });
          return;
        }
        setClipboard({ mode, kind: "playlists", playlists: m.selectedPlaylists });
        writeSystemClipboard(linksFor(m.selected));
        ops.toast({ title: `${m.selectedPlaylists.length}개 플레이리스트를 복사했습니다.`, message: "다른 플레이리스트 안에 붙여넣으면 병합, '내 플레이리스트'에 붙여넣으면 사본이 만들어집니다.", kind: "info" }, 4000);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m, setClipboard, ops],
  );

  /** 중복 확인 후 대상 플레이리스트에 동영상 넣기 */
  const putVideos = useCallback(
    async (targetId: string, videos: (VideoInfo | PlaylistItem)[], how: "copy" | "move" | "add", position?: number) => {
      const target = await ops.ensureItems(targetId).catch(() => [] as PlaylistItem[]);
      const existing = new Set(target.map((i) => i.videoId));
      const dups = videos.filter((v) => existing.has(v.videoId));
      let list = videos;
      if (dups.length) {
        const title = m.titles.get(targetId) ?? "플레이리스트";
        const r = await dialog<"skip" | "all">((close) => (
          <DuplicateDialog close={close} dupCount={dups.length} total={videos.length} targetTitle={title} samples={dups.map((d) => d.title)} />
        ));
        if (!r) return false;
        if (r === "skip") list = videos.filter((v) => !existing.has(v.videoId));
        if (!list.length) {
          ops.toast({ title: "추가할 새 동영상이 없습니다.", kind: "info" });
          return false;
        }
      }
      if (how === "add") await ops.addVideos(targetId, list, { position });
      else await ops.transfer(list as PlaylistItem[], targetId, how, { position });
      return true;
    },
    [ops, dialog, m.titles],
  );

  const pasteInto = useCallback(
    async (targetId?: string, pastedText?: string, how = clipboard?.mode) => {
      const tid = targetId ?? (m.loc.kind === "playlist" ? m.loc.id : undefined);
      const targetRO = tid ? (tid === m.likesId || (m.current?.id === tid && m.current.readOnly)) : false;

      // 시스템 클립보드에 새 YouTube 링크가 있으면 우선 사용.
      // Ctrl+V는 브라우저 paste 이벤트로 받은 텍스트를 쓰고(권한 요청 없음),
      // 버튼/메뉴로 붙여넣을 때는 앱 안 클립보드가 비어 있을 때만 시스템 클립보드를 읽습니다.
      let sysText = pastedText ?? "";
      if (pastedText === undefined && !clipboard) {
        try {
          sysText = (await navigator.clipboard?.readText?.()) ?? "";
        } catch {}
      }
      const sysIds = sysText && sysText !== lastSystemClipboardText ? extractVideoIds(sysText) : [];

      if (sysIds.length && tid && !targetRO) {
        const infos = await ops.backend.lookupVideos(sysIds);
        if (!infos.length) {
          ops.toast({ title: "동영상 정보를 찾을 수 없습니다.", kind: "error" });
          return;
        }
        await putVideos(tid, infos, "add");
        return;
      }
      if (!clipboard) {
        ops.toast({ title: "붙여넣을 항목이 없습니다.", message: "동영상을 복사하거나 YouTube 링크를 복사한 뒤 붙여넣으세요.", kind: "info" });
        return;
      }
      if (clipboard.kind === "playlists") {
        if (!tid) {
          for (const p of clipboard.playlists) await ops.duplicatePlaylist(p);
          return;
        }
        if (targetRO) return void ops.toast({ title: "읽기 전용 플레이리스트에는 붙여넣을 수 없습니다.", kind: "error" });
        const videos: PlaylistItem[] = [];
        for (const p of clipboard.playlists) {
          if (p.id === tid) continue;
          videos.push(...(await ops.ensureItems(p.id)).filter((i) => !i.unavailable));
        }
        await putVideos(tid, videos, "add");
        return;
      }
      if (!tid) {
        ops.toast({ title: "동영상은 플레이리스트 안에 붙여넣을 수 있습니다.", kind: "info" });
        return;
      }
      if (targetRO) return void ops.toast({ title: "읽기 전용 플레이리스트에는 붙여넣을 수 없습니다.", kind: "error" });
      if (how === "cut") {
        if (clipboard.sourceId === tid) return;
        const ok = await putVideos(tid, clipboard.items, "move");
        if (ok) setClipboard(null);
      } else {
        await putVideos(tid, clipboard.items, "copy");
      }
    },
    [m, clipboard, ops, putVideos, setClipboard],
  );

  const newPlaylist = useCallback(async () => {
    if (m.loc.kind === "library" && !m.globalSearch) {
      m.setTab({ renaming: "__new__", sel: [] });
      return null;
    }
    const input = await dialog<{ title: string; description?: string; privacy: "private" | "public" | "unlisted" }>((close) => (
      <NewPlaylistDialog close={close} />
    ));
    if (!input) return null;
    try {
      const p = await ops.createPlaylist(input);
      ops.toast({ title: `'${p.title}' 플레이리스트를 만들었습니다.`, kind: "success" });
      return p;
    } catch (e) {
      ops.toast({ title: "플레이리스트를 만들지 못했습니다.", message: String((e as Error).message), kind: "error" });
      return null;
    }
  }, [m, dialog, ops]);

  const rename = useCallback(() => {
    const p = m.selectedPlaylists[0];
    if (p && !p.readOnly) {
      m.setTab({ renaming: `p:${p.id}` });
    } else if (m.loc.kind === "playlist" && m.current && !m.current.readOnly && m.selected.length === 0) {
      properties();
    } else if (m.selectedVideos.length) {
      ops.toast({ title: "YouTube 동영상의 이름은 바꿀 수 없습니다.", kind: "info" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, ops]);

  const commitRename = useCallback(
    async (key: string, value: string) => {
      m.setTab({ renaming: null });
      const title = value.trim();
      if (key === "__new__") {
        try {
          const p = await ops.createPlaylist({ title: title || "새 플레이리스트", privacy: "private" });
          m.setSelection([`p:${p.id}`], `p:${p.id}`, `p:${p.id}`);
        } catch (e) {
          ops.toast({ title: "플레이리스트를 만들지 못했습니다.", message: String((e as Error).message), kind: "error" });
        }
        return;
      }
      const p = m.playlists?.find((x) => `p:${x.id}` === key);
      if (!p || !title || title === p.title) return;
      try {
        await ops.updatePlaylist(p, { title });
      } catch (e) {
        ops.toast({ title: "이름을 바꾸지 못했습니다.", message: String((e as Error).message), kind: "error" });
      }
    },
    [m, ops],
  );

  const remove = useCallback(
    async (permanent = false, entries: Entry[] = m.selected) => {
      const vids = entries.filter((e): e is Extract<Entry, { kind: "video" }> => e.kind === "video").map((e) => e.item);
      const pls = entries.filter((e): e is Extract<Entry, { kind: "playlist" }> => e.kind === "playlist").map((e) => e.playlist);
      const bins = entries.filter((e): e is Extract<Entry, { kind: "bin" }> => e.kind === "bin").map((e) => e.bin);
      if (bins.length) {
        const r = await dialog<{ ok: boolean }>((close) => (
          <ConfirmDialog
            title="영구 삭제"
            message={`휴지통에서 ${bins.length}개 항목을 영구 삭제하시겠습니까?\n(YouTube에서는 이미 삭제된 상태이며, 복원 기록만 지웁니다.)`}
            okLabel="삭제"
            danger
            close={close}
          />
        ));
        if (r?.ok) ops.purge(bins.map((b) => b.id));
        return;
      }
      const roVideos = vids.filter((v) => v.playlistId === m.likesId || (m.current?.id === v.playlistId && m.current.readOnly));
      if (roVideos.length) {
        ops.toast({ title: "읽기 전용 플레이리스트의 항목은 삭제할 수 없습니다.", kind: "error" });
        return;
      }
      const writablePls = pls.filter((p) => !p.readOnly);
      if (!vids.length && !writablePls.length) return;
      const count = vids.length + writablePls.length;
      if (permanent || settings.confirmDelete || writablePls.length) {
        const what =
          writablePls.length && !vids.length
            ? writablePls.length === 1
              ? `'${writablePls[0].title}' 플레이리스트를`
              : `${writablePls.length}개 플레이리스트를`
            : count === 1
              ? `'${(vids[0] ?? writablePls[0]).title}'${josa((vids[0] ?? writablePls[0]).title, "을/를").slice(-1)}`
              : `${count}개 항목을`;
        const r = await dialog<{ ok: boolean }>((close) => (
          <ConfirmDialog
            title={permanent ? "영구 삭제" : "휴지통으로 이동"}
            message={
              permanent
                ? `${what} 영구 삭제하시겠습니까?\n휴지통을 거치지 않으며, 실행 취소 시 다시 추가하는 방식으로만 복구됩니다.`
                : `${what} YouTube에서 삭제하고 휴지통으로 이동하시겠습니까?\n휴지통에서 언제든 복원할 수 있습니다.`
            }
            okLabel={permanent ? "영구 삭제" : "삭제"}
            danger={permanent}
            icon={<Delete20Regular className="text-danger" />}
            close={close}
          />
        ));
        if (!r?.ok) return;
      }
      if (vids.length) await ops.removeItems(vids, { permanent });
      if (writablePls.length) await ops.deletePlaylists(writablePls, { permanent });
      m.setSelection([]);
    },
    [m, dialog, ops, settings.confirmDelete],
  );

  const properties = useCallback(
    async (entry?: Entry) => {
      const e = entry ?? m.selected[0];
      if (e?.kind === "video") {
        await dialog((close) => <VideoPropertiesDialog item={e.item} playlistTitle={m.titles.get(e.item.playlistId)} close={() => close()} />);
        return;
      }
      const p = e?.kind === "playlist" ? e.playlist : !e ? m.current : undefined;
      if (!p) return;
      const r = await dialog<{ title: string; description?: string; privacy: "private" | "public" | "unlisted" }>((close) => (
        <PlaylistPropertiesDialog playlist={p} items={p.id === m.current?.id ? m.items : m.allItems.get(p.id)} close={close} />
      ));
      if (r) {
        try {
          await ops.updatePlaylist(p, r);
          ops.toast({ title: "속성을 저장했습니다.", kind: "success" });
        } catch (err) {
          ops.toast({ title: "속성을 저장하지 못했습니다.", message: String((err as Error).message), kind: "error" });
        }
      }
    },
    [m, dialog, ops],
  );

  const pickTarget = useCallback(
    async (how: "move" | "copy") => {
      const exclude = m.loc.kind === "playlist" ? m.loc.id : undefined;
      return dialog<string>((close) => (
        <PickPlaylistDialog
          title={how === "move" ? "이동할 위치" : "복사할 위치"}
          okLabel={how === "move" ? "이동" : "복사"}
          playlists={writablePlaylists}
          excludeId={exclude}
          close={close}
          onCreate={async () => {
            const input = await dialog<{ title: string; description?: string; privacy: "private" | "public" | "unlisted" }>((c) => <NewPlaylistDialog close={c} />);
            if (!input) return null;
            return ops.createPlaylist(input);
          }}
        />
      ));
    },
    [m, dialog, writablePlaylists, ops],
  );

  const moveTo = useCallback(async () => {
    if (!m.selectedVideos.length) return;
    const tid = await pickTarget("move");
    if (tid) await putVideos(tid, m.selectedVideos, m.readOnly ? "copy" : "move");
  }, [m, pickTarget, putVideos]);

  const copyTo = useCallback(async () => {
    let videos: PlaylistItem[] = m.selectedVideos;
    if (!videos.length && m.selectedPlaylists.length) {
      videos = [];
      for (const p of m.selectedPlaylists) videos.push(...(await ops.ensureItems(p.id)).filter((i) => !i.unavailable));
    }
    if (!videos.length) return;
    const tid = await pickTarget("copy");
    if (tid) await putVideos(tid, videos, "copy");
  }, [m, pickTarget, putVideos, ops]);

  const addByUrl = useCallback(async () => {
    if (m.loc.kind !== "playlist" || m.readOnly || !m.current) {
      ops.toast({ title: "동영상을 추가할 플레이리스트를 먼저 여세요.", kind: "info" });
      return;
    }
    const ids = await dialog<string[]>((close) => <AddUrlsDialog close={close} targetTitle={m.current!.title} />);
    if (!ids?.length) return;
    const infos = await ops.backend.lookupVideos(ids);
    const missing = ids.length - infos.length;
    if (!infos.length) return void ops.toast({ title: "동영상을 찾을 수 없습니다.", kind: "error" });
    if (missing) ops.toast({ title: `${missing}개 동영상은 찾을 수 없어 제외했습니다.`, kind: "info" });
    await putVideos(m.current.id, infos, "add");
  }, [m, dialog, ops, putVideos]);

  /* ───────── 선택 ───────── */

  const selectAll = useCallback(() => m.setSelection(m.entries.map((e) => e.key)), [m]);
  const selectNone = useCallback(() => m.setSelection([], null, null), [m]);
  const invert = useCallback(() => m.setSelection(m.entries.filter((e) => !m.selSet.has(e.key)).map((e) => e.key)), [m]);

  const selectDuplicates = useCallback(() => {
    const seen = new Set<string>();
    const keys: string[] = [];
    [...m.entries]
      .filter((e): e is Extract<Entry, { kind: "video" }> => e.kind === "video")
      .sort((a, b) => a.item.position - b.item.position)
      .forEach((e) => {
        if (seen.has(e.item.videoId)) keys.push(e.key);
        else seen.add(e.item.videoId);
      });
    m.setSelection(keys);
    ops.toast({
      title: keys.length ? `중복된 동영상 ${keys.length}개를 선택했습니다.` : "중복된 동영상이 없습니다.",
      message: keys.length ? "처음 나오는 항목은 남기고 나중에 추가된 중복만 선택했습니다. " + say("Delete 키로 정리하세요.", "⌘⌫로 정리하세요.") : undefined,
      kind: keys.length ? "success" : "info",
    });
  }, [m, ops]);

  const selectUnavailable = useCallback(() => {
    const keys = m.entries.filter((e) => e.kind === "video" && e.item.unavailable).map((e) => e.key);
    m.setSelection(keys);
    ops.toast({
      title: keys.length ? `사용할 수 없는 동영상 ${keys.length}개를 선택했습니다.` : "사용할 수 없는 동영상이 없습니다.",
      message: keys.length ? "삭제되었거나 비공개로 바뀐 동영상입니다." : undefined,
      kind: keys.length ? "success" : "info",
    });
  }, [m, ops]);

  /* ───────── 도구 ───────── */

  const saveOrder = useCallback(
    async (kind: "sort" | "shuffle" | "reverse") => {
      if (!m.current || m.readOnly || !m.items) return;
      const all = m.items;
      let target: PlaylistItem[];
      if (kind === "shuffle") target = shuffle(all);
      else if (kind === "reverse") target = [...all].reverse();
      else {
        const sortedVisible = m.entries.filter((e): e is Extract<Entry, { kind: "video" }> => e.kind === "video").map((e) => e.item);
        const rest = all.filter((i) => !sortedVisible.includes(i));
        target = [...sortedVisible, ...rest];
      }
      // 대략적인 비용: 이동해야 할 항목 수 × 50
      const changed = target.filter((t, i) => all[i]?.id !== t.id).length;
      const est = Math.min(changed, all.length - 1) * QUOTA_COST.write;
      const label = kind === "shuffle" ? "무작위로 섞기" : kind === "reverse" ? "순서 뒤집기" : `'${SORT_LABELS[m.sort.key]}' 순으로 정렬`;
      const r = await dialog<{ ok: boolean }>((close) => (
        <ConfirmDialog
          title="YouTube에 순서 저장"
          message={`'${m.current!.title}'의 실제 재생 순서를 ${label}하여 저장합니다.\n\n최대 ${changed}개 항목을 옮기며 API 할당량을 최대 약 ${est.toLocaleString()} 단위 사용합니다. 계속하시겠습니까?`}
          okLabel="저장"
          close={close}
        />
      ));
      if (!r?.ok) return;
      await ops.applyOrder(m.current.id, target, { label: `${label} 중` });
      if (kind === "sort") m.setSort({ key: "position", dir: "asc" });
    },
    [m, dialog, ops],
  );

  const exportPlaylist = useCallback(
    async (format: "csv" | "json" | "txt", playlist?: Playlist) => {
      const p = playlist ?? m.current;
      if (!p) return;
      const items = p.id === m.current?.id && m.items ? m.items : await ops.ensureItems(p.id);
      const name = safeFilename(p.title);
      if (format === "json") {
        downloadFile(`${name}.json`, JSON.stringify({ playlist: p, items }, null, 2), "application/json");
      } else if (format === "txt") {
        downloadFile(`${name}.txt`, items.map((i) => videoUrl(i.videoId)).join("\n"), "text/plain");
      } else {
        const header = ["순서", "제목", "채널", "길이", "조회수", "게시 날짜", "추가한 날짜", "URL", "상태"];
        const rows = items.map((i) => [
          i.position + 1,
          i.title,
          i.channelTitle,
          formatDuration(i.durationSec),
          i.viewCount ?? "",
          i.videoPublishedAt?.slice(0, 10) ?? "",
          i.addedAt?.slice(0, 10) ?? "",
          videoUrl(i.videoId),
          i.unavailable ? "사용 불가" : "",
        ]);
        const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\r\n");
        downloadFile(`${name}.csv`, csv, "text/csv;charset=utf-8");
      }
      ops.toast({ title: `'${p.title}'을(를) ${format.toUpperCase()} 파일로 내보냈습니다.`, kind: "success" });
    },
    [m, ops],
  );

  const backupAll = useCallback(async () => {
    const pls = m.playlists ?? [];
    const out: { playlist: Playlist; items: PlaylistItem[] }[] = [];
    for (const p of pls) out.push({ playlist: p, items: await ops.ensureItems(p.id) });
    downloadFile(
      `youtube-playlists-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ exportedAt: new Date().toISOString(), playlists: out }, null, 2),
      "application/json",
    );
    ops.toast({ title: `플레이리스트 ${pls.length}개를 백업했습니다.`, kind: "success" });
  }, [m.playlists, ops]);

  const togglePin = useCallback(
    (p: Playlist) => {
      setPins((all) => {
        const list = all[m.mode] ?? [];
        const next = list.includes(p.id) ? list.filter((x) => x !== p.id) : [...list, p.id];
        return { ...all, [m.mode]: next };
      });
    },
    [setPins, m.mode],
  );

  const restoreSelected = useCallback(
    async (entries = m.selectedBin) => {
      if (!entries.length) return;
      await ops.restore(entries);
      m.setSelection([]);
    },
    [m, ops],
  );

  const emptyBin = useCallback(async () => {
    if (!m.bin.length) return;
    const r = await dialog<{ ok: boolean }>((close) => (
      <ConfirmDialog
        title="휴지통 비우기"
        message={`휴지통의 ${m.bin.length}개 항목 기록을 모두 지우시겠습니까?\n비운 뒤에는 복원할 수 없습니다.`}
        okLabel="비우기"
        danger={!isMac()} // macOS에서는 사용자가 고른 비우기를 보통 단추로 둔다
        close={close}
      />
    ));
    if (r?.ok) ops.emptyBin();
  }, [m.bin.length, dialog, ops]);

  /* ───────── 메뉴 구성 ───────── */

  const canPaste = m.loc.kind === "playlist" ? !m.readOnly : m.loc.kind === "library";

  const contextMenuFor = useCallback(
    (entry: Entry | null): { items: MenuItem[]; quick?: MenuItem[] } => {
      if (!entry) {
        // 빈 공간
        const items: MenuItem[] = [
          {
            label: "보기",
            icon: <SelectAllOn20Regular />,
            submenu: (["large", "medium", "tiles", "details"] as ViewMode[]).map((v) => ({
              label: VIEW_LABELS[v],
              checked: settings.viewMode === v,
              onClick: () => m.setSettings({ viewMode: v }),
            })),
          },
          {
            label: "정렬 기준",
            icon: <ArrowSort20Regular />,
            submenu: [
              ...sortKeysFor(m).map((k) => ({
                label: SORT_LABELS[k],
                checked: m.sort.key === k,
                onClick: () => m.setSort({ key: k, dir: m.sort.key === k ? m.sort.dir : "asc" }),
              })),
              { divider: true },
              { label: "오름차순", checked: m.sort.dir === "asc", onClick: () => m.setSort({ ...m.sort, dir: "asc" }) },
              { label: "내림차순", checked: m.sort.dir === "desc", onClick: () => m.setSort({ ...m.sort, dir: "desc" }) },
            ],
          },
          { label: "새로 고침", icon: <ArrowClockwise20Regular />, shortcut: say("F5", ""), onClick: m.refresh },
          { divider: true },
        ];
        if (m.loc.kind === "recycle") {
          items.push(
            { label: "모두 복원", icon: <ArrowUndo20Regular />, disabled: !m.bin.length, onClick: () => restoreSelected(m.bin) },
            { label: "휴지통 비우기", icon: <DeleteDismiss20Regular />, disabled: !m.bin.length, onClick: emptyBin },
          );
          return { items };
        }
        items.push({ label: "붙여넣기", icon: <ClipboardPaste20Regular />, shortcut: say("Ctrl+V", "⌘V"), disabled: !canPaste, onClick: () => pasteInto() });
        items.push({ label: "실행 취소", icon: <ArrowUndo20Regular />, shortcut: say("Ctrl+Z", "⌘Z"), onClick: () => ops.undo() });
        items.push({ divider: true });
        if (m.loc.kind === "library" || m.loc.kind === "home")
          items.push({ label: say("새 플레이리스트", "새로운 플레이리스트"), icon: <FolderAdd20Regular />, shortcut: say("Ctrl+Shift+N", "⌥⌘N"), onClick: newPlaylist });
        if (m.loc.kind === "playlist" && !m.readOnly) {
          items.push({ label: "URL로 동영상 추가", icon: <Link20Regular />, onClick: addByUrl });
        }
        if (m.loc.kind === "playlist" && m.items?.length) {
          items.push({ label: "모두 재생", icon: <Play20Regular />, onClick: () => play(m.items!.filter((i) => !i.unavailable), 0, m.current?.title) });
        }
        if (m.current) items.push({ label: say("속성", "정보 가져오기"), icon: <Info20Regular />, shortcut: say("Alt+Enter", "⌘I"), onClick: () => properties() });
        return { items };
      }

      if (entry.kind === "bin") {
        return {
          items: [
            { label: "복원", icon: <ArrowUndo20Regular />, onClick: () => restoreSelected() },
            { divider: true },
            { label: "기록 삭제", icon: <Delete20Regular />, onClick: () => remove(true) },
          ],
        };
      }

      if (entry.kind === "playlist") {
        const p = entry.playlist;
        const pinned = myPins.includes(p.id);
        const multi = m.selectedPlaylists.length > 1;
        const quick: MenuItem[] = [
          { label: "복사", icon: <Copy20Regular />, onClick: () => copyCut("copy") },
          { label: "이름 바꾸기", icon: <Rename20Regular />, disabled: p.readOnly || multi, onClick: rename },
          { label: "공유 (링크 복사)", icon: <Share20Regular />, onClick: () => share() },
          { label: say("삭제", "휴지통으로 이동"), icon: <Delete20Regular />, disabled: p.readOnly, onClick: () => remove(false) },
        ];
        const items: MenuItem[] = [
          { label: "열기", icon: <FolderOpen20Regular />, shortcut: say("Enter", "⌘O"), onClick: () => open(entry) },
          { label: say("새 탭에서 열기", "새로운 탭에서 열기"), icon: <TabAdd20Regular />, onClick: () => open(entry, { newTab: true }) },
          { label: say("새 창에서 열기", "새로운 윈도우에서 열기"), icon: <WindowNew20Regular />, onClick: () => open(entry, { newWindow: true }) },
          {
            label: "모두 재생",
            icon: <Play20Regular />,
            onClick: async () => play((await ops.ensureItems(p.id)).filter((i) => !i.unavailable), 0, p.title),
          },
          { label: "YouTube에서 열기", icon: <Open20Regular />, onClick: () => openInYouTube([entry]) },
          { divider: true },
          { label: pinned ? say("즐겨찾기에서 제거", "사이드바에서 제거") : say("즐겨찾기에 고정", "사이드바에 추가"), icon: pinned ? <PinOff20Regular /> : <Pin20Regular />, onClick: () => togglePin(p) },
          { label: "붙여넣기", icon: <ClipboardPaste20Regular />, disabled: p.readOnly || !clipboard, onClick: () => pasteInto(p.id) },
          { label: "복사할 위치...", icon: <DocumentCopy20Regular />, onClick: copyTo },
          { label: say("사본 만들기", "복제"), icon: <CopySelect20Regular />, onClick: () => ops.duplicatePlaylist(p) },
          {
            label: "내보내기",
            icon: <ArrowDownload20Regular />,
            submenu: [
              { label: "CSV (엑셀)", onClick: () => exportPlaylist("csv", p) },
              { label: "JSON", onClick: () => exportPlaylist("json", p) },
              { label: "링크 목록 (TXT)", onClick: () => exportPlaylist("txt", p) },
            ],
          },
          { divider: true },
          { label: say("속성", "정보 가져오기"), icon: <Info20Regular />, shortcut: say("Alt+Enter", "⌘I"), onClick: () => properties(entry) },
        ];
        return { items, quick };
      }

      // 동영상
      const it = entry.item;
      const ro = m.readOnly || m.globalSearch ? it.playlistId === m.likesId || (m.current?.readOnly ?? false) : false;
      const quick: MenuItem[] = [
        { label: say("잘라내기", "오려두기"), icon: <Cut20Regular />, disabled: ro, onClick: () => copyCut("cut") },
        { label: "복사", icon: <Copy20Regular />, onClick: () => copyCut("copy") },
        { label: "공유 (링크 복사)", icon: <Share20Regular />, onClick: () => share() },
        { label: say("삭제", "휴지통으로 이동"), icon: <Delete20Regular />, disabled: ro, onClick: () => remove(false) },
      ];
      const items: MenuItem[] = [
        { label: m.selectedVideos.length > 1 ? `선택한 ${m.selectedVideos.length}개 재생` : "재생", icon: <Play20Regular />, shortcut: say("Enter", "⌘O"), disabled: it.unavailable && m.selectedVideos.length <= 1, onClick: () => open(entry) },
        { label: "YouTube에서 열기", icon: <Open20Regular />, onClick: () => openInYouTube() },
        ...(m.globalSearch
          ? [{ label: say("파일 위치 열기", "상위 폴더에서 보기"), icon: <FolderOpen20Regular />, onClick: () => m.navigate({ kind: "playlist", id: it.playlistId }, { select: [entry.key] }) }]
          : []),
        { divider: true },
        { label: "이동할 위치...", icon: <ArrowMove20Regular />, disabled: ro, onClick: moveTo },
        { label: "복사할 위치...", icon: <DocumentCopy20Regular />, onClick: copyTo },
        ...(m.loc.kind === "playlist" && !m.readOnly && m.sort.key === "position"
          ? [
              { divider: true },
              {
                label: "맨 위로 이동",
                icon: <ArrowUndo16Regular style={{ transform: "rotate(90deg)" }} />,
                onClick: () => ops.moveWithin(it.playlistId, m.selectedVideos, 0),
              },
              {
                label: "맨 아래로 이동",
                icon: <ArrowUndo16Regular style={{ transform: "rotate(-90deg)" }} />,
                onClick: () => ops.moveWithin(it.playlistId, m.selectedVideos, (m.items?.length ?? 0)),
              },
            ]
          : []),
        { divider: true },
        { label: "링크 복사", icon: <Link20Regular />, onClick: () => share() },
        { label: say("속성", "정보 가져오기"), icon: <Info20Regular />, shortcut: say("Alt+Enter", "⌘I"), onClick: () => properties(entry) },
      ];
      return { items, quick };
    },
    [
      m,
      settings.viewMode,
      canPaste,
      pasteInto,
      ops,
      newPlaylist,
      addByUrl,
      play,
      properties,
      restoreSelected,
      emptyBin,
      remove,
      myPins,
      copyCut,
      rename,
      share,
      open,
      openInYouTube,
      togglePin,
      clipboard,
      copyTo,
      exportPlaylist,
      moveTo,
    ],
  );

  const showContextMenu = useCallback(
    (e: { clientX: number; clientY: number }, entry: Entry | null) => {
      const { items, quick } = contextMenuFor(entry);
      menu.open(e, items, quick);
    },
    [contextMenuFor, menu],
  );

  return {
    open,
    play,
    openInYouTube,
    share,
    cut: () => copyCut("cut"),
    copy: () => copyCut("copy"),
    paste: pasteInto,
    canPaste,
    newPlaylist,
    rename,
    commitRename,
    remove,
    properties,
    moveTo,
    copyTo,
    addByUrl,
    selectAll,
    selectNone,
    invert,
    selectDuplicates,
    selectUnavailable,
    saveOrder,
    exportPlaylist,
    backupAll,
    togglePin,
    myPins,
    restoreSelected,
    emptyBin,
    putVideos,
    showContextMenu,
    contextMenuFor,
    clipboard,
    undo: ops.undo,
    ops,
    icons: { Add20Regular, EyeOff20Regular, ArrowShuffle20Regular },
  };
}

export type Commands = ReturnType<typeof useCommands>;
