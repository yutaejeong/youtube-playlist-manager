"use client";

import { ChevronDown12Regular, ChevronUp12Regular, ArrowClockwise16Regular } from "@fluentui/react-icons";
import { useAtomValue, useSetAtom } from "jotai";
import { Button } from "os-native-ui";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { friendlyError } from "@/lib/backend/types";
import {
  extractVideoIds,
  formatCompact,
  formatDate,
  formatDateShort,
  formatDuration,
  formatNumber,
  privacyLabel,
  videoUrl,
  playlistUrl,
} from "@/lib/format";
import { addKey, isMac, isSecondaryClick, say } from "@/lib/keys";
import type { Entry, Playlist, PlaylistItem, SortKey } from "@/lib/types";
import { clipboardAtom, dragHintAtom } from "@/store/atoms";
import { FolderIcon, RecycleBinIcon, Spinner, Thumb } from "../icons";
import type { Commands } from "./commands";
import { DND_MIME, dnd, dropEffectFor } from "./dnd";
import { useExplorer, type ExplorerModel } from "./model";
import { useDropTarget } from "./NavPane";

/* ───────────── 열 정의 ───────────── */

interface Col {
  id: string;
  label: string;
  w: number;
  sort?: SortKey;
  align?: "right";
  render?: (e: Entry, m: ExplorerModel) => React.ReactNode;
}

function columnsFor(m: ExplorerModel): { group: string; cols: Col[] } {
  if (m.loc.kind === "recycle") {
    return {
      group: "bin",
      cols: [
        { id: "name", label: "이름", w: 380, sort: "title" },
        {
          id: "location",
          label: "원래 위치",
          w: 200,
          sort: "location",
          render: (e) => (e.kind === "bin" ? (e.bin.kind === "video" ? e.bin.fromTitle : "내 플레이리스트") : ""),
        },
        { id: "deleted", label: "삭제한 날짜", w: 170, sort: "deletedAt", render: (e) => (e.kind === "bin" ? formatDate(e.bin.deletedAt) : "") },
        {
          id: "type",
          label: "종류",
          w: 150,
          sort: "count",
          render: (e) => (e.kind === "bin" ? (e.bin.kind === "video" ? "동영상" : `플레이리스트 (${e.bin.items.length}개)`) : ""),
        },
      ],
    };
  }
  if (m.loc.kind === "library" && !m.globalSearch) {
    return {
      group: "pl",
      cols: [
        { id: "name", label: "이름", w: 360, sort: "title" },
        { id: "count", label: "동영상", w: 90, sort: "count", align: "right", render: (e) => (e.kind === "playlist" ? `${formatNumber(e.playlist.itemCount)}개` : "") },
        { id: "privacy", label: "공개 범위", w: 100, sort: "privacy", render: (e) => (e.kind === "playlist" ? (e.playlist.special ? "-" : privacyLabel(e.playlist.privacy)) : "") },
        { id: "created", label: "만든 날짜", w: 170, sort: "created", render: (e) => (e.kind === "playlist" && !e.playlist.special ? formatDate(e.playlist.publishedAt) : "") },
        { id: "desc", label: "설명", w: 280, render: (e) => (e.kind === "playlist" ? e.playlist.description : "") },
      ],
    };
  }
  const cols: Col[] = [
    ...(m.globalSearch ? [] : [{ id: "pos", label: "#", w: 52, sort: "position" as SortKey, align: "right" as const, render: (e: Entry) => (e.kind === "video" ? e.item.position + 1 : "") }]),
    { id: "name", label: "이름", w: 420, sort: "title" },
    { id: "channel", label: "채널", w: 170, sort: "channel", render: (e) => (e.kind === "video" ? e.item.channelTitle : e.kind === "playlist" ? "플레이리스트" : "") },
    { id: "dur", label: "길이", w: 78, sort: "duration", align: "right", render: (e) => (e.kind === "video" && !e.item.unavailable ? formatDuration(e.item.durationSec) : "") },
    ...(m.globalSearch
      ? [{ id: "loc", label: "위치", w: 180, sort: "location" as SortKey, render: (e: Entry, mm: ExplorerModel) => (e.kind === "video" ? mm.titles.get(e.item.playlistId) : "") }]
      : []),
    { id: "added", label: "추가한 날짜", w: 165, sort: "addedAt", render: (e) => (e.kind === "video" ? formatDate(e.item.addedAt) : "") },
    { id: "pub", label: "게시 날짜", w: 110, sort: "published", render: (e) => (e.kind === "video" ? formatDateShort(e.item.videoPublishedAt) : "") },
    { id: "views", label: "조회수", w: 100, sort: "views", align: "right", render: (e) => (e.kind === "video" && e.item.viewCount !== undefined ? formatNumber(e.item.viewCount) : "") },
  ];
  return { group: "video", cols };
}

/* ───────────── 인라인 이름 바꾸기 ───────────── */

function RenameInput({ initial, onCommit, onCancel }: { initial: string; onCommit: (v: string) => void; onCancel: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return (
    <input
      ref={ref}
      defaultValue={initial}
      maxLength={150}
      className="w-full min-w-0 rounded-[2px] border border-[var(--accent)] bg-[var(--surface)] px-1 py-0.5 text-[13px] text-fg outline-none"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          done.current = true;
          onCommit(e.currentTarget.value);
        }
        if (e.key === "Escape") {
          done.current = true;
          onCancel();
        }
      }}
      onBlur={(e) => {
        if (!done.current) onCommit(e.currentTarget.value);
      }}
    />
  );
}

/* ───────────── 항목 아이콘 / 이름 ───────────── */

function entryIcon(e: Entry, size: "s" | "m" | "l" | "t") {
  const folder = { s: 22, m: 84, l: 128, t: 60 }[size];
  if (e.kind === "playlist") {
    return (
      <FolderIcon
        size={folder}
        thumb={size === "s" ? undefined : e.playlist.thumbnail}
        special={e.playlist.special}
        readOnly={e.playlist.readOnly}
        privacy={e.playlist.privacy}
      />
    );
  }
  if (e.kind === "bin" && e.bin.kind === "playlist") return <FolderIcon size={folder} />;
  const item: PlaylistItem | undefined = e.kind === "video" ? e.item : e.kind === "bin" && e.bin.kind === "video" ? e.bin.item : undefined;
  const w = { s: 48, m: 160, l: 224, t: 128 }[size];
  return (
    <div style={{ width: w }}>
      <Thumb src={item?.thumbnail} duration={item?.durationSec} unavailable={item?.unavailable} rounded={size === "s" ? 3 : 6} showDuration={size !== "s"} />
    </div>
  );
}

function entryName(e: Entry) {
  if (e.kind === "video") return e.item.title;
  if (e.kind === "playlist") return e.playlist.title;
  return e.bin.kind === "video" ? e.bin.item.title : e.bin.playlist.title;
}

function entrySub(e: Entry, m: ExplorerModel) {
  if (e.kind === "video") {
    const parts = [e.item.channelTitle];
    if (m.globalSearch) parts.push(m.titles.get(e.item.playlistId) ?? "");
    return parts.filter(Boolean).join(" · ");
  }
  if (e.kind === "playlist") return `동영상 ${formatNumber(e.playlist.itemCount)}개${e.playlist.special ? "" : ` · ${privacyLabel(e.playlist.privacy)}`}`;
  return e.bin.kind === "video" ? `원래 위치: ${e.bin.fromTitle}` : `플레이리스트 · ${e.bin.items.length}개`;
}

/* ───────────── 항목 ───────────── */

interface ItemProps {
  entry: Entry;
  index: number;
  view: "details" | "large" | "medium" | "tiles";
  selected: boolean;
  focused: boolean;
  cut: boolean;
  renaming: boolean;
  checkboxes: boolean;
  cols: Col[];
  widths: number[];
  m: ExplorerModel;
  cmd: Commands;
  dropLine: "before" | "after" | null;
  onPointerDown: (e: React.PointerEvent, entry: Entry, index: number) => void;
  onClick: (e: React.MouseEvent, entry: Entry, index: number) => void;
  onDragStart: (e: React.DragEvent, entry: Entry) => void;
  onRowDragOver: (e: React.DragEvent, index: number) => void;
  onToggleCheck: (entry: Entry) => void;
}

const Item = memo(function Item(p: ItemProps) {
  const { entry: e, m, cmd } = p;
  const target = e.kind === "playlist" ? e.playlist : undefined;
  const drop = useDropTarget(cmd, target);
  const unavailable = e.kind === "video" && e.item.unavailable;
  const name = entryName(e);

  const common = {
    "data-key": e.key,
    "data-index": p.index,
    "data-view": p.view,
    draggable: !p.renaming && e.kind !== "bin",
    onPointerDown: (ev: React.PointerEvent) => p.onPointerDown(ev, e, p.index),
    onClick: (ev: React.MouseEvent) => p.onClick(ev, e, p.index),
    onDoubleClick: () => (e.kind === "bin" ? cmd.restoreSelected() : cmd.open(e)),
    onContextMenu: (ev: React.MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
      cmd.showContextMenu(ev, e);
    },
    onDragStart: (ev: React.DragEvent) => p.onDragStart(ev, e),
    onDragOver: (ev: React.DragEvent) => {
      if (target) drop.props.onDragOver?.(ev);
      else p.onRowDragOver(ev, p.index);
    },
    ...(target ? { onDragLeave: drop.props.onDragLeave, onDrop: drop.props.onDrop } : {}),
    title: e.kind === "video" ? `${name}\n${e.item.channelTitle}${e.item.durationSec ? `\n길이: ${formatDuration(e.item.durationSec)}` : ""}` : name,
    role: "option",
    "aria-selected": p.selected,
  };

  const stateCls = `${p.selected ? "row-sel" : drop.over ? "bg-[var(--sel-hover)]" : "hover:bg-[var(--hover)]"} ${
    p.focused ? "outline outline-1 -outline-offset-1 outline-[var(--sel-border)]" : ""
  } ${p.cut ? "opacity-50" : ""}`;

  const check = p.checkboxes ? (
    <span
      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border text-[10px]"
      style={{
        borderColor: p.selected ? "var(--accent)" : "var(--text-2)",
        background: p.selected ? "var(--accent)" : "transparent",
        color: "var(--on-accent)",
      }}
      onPointerDown={(ev) => {
        ev.stopPropagation();
        p.onToggleCheck(e);
      }}
    >
      {p.selected ? "✓" : ""}
    </span>
  ) : null;

  const nameNode = p.renaming ? (
    <RenameInput
      initial={name}
      onCommit={(v) => cmd.commitRename(e.key, v)}
      onCancel={() => m.setTab({ renaming: null })}
    />
  ) : (
    <span className={`truncate ${unavailable ? "italic text-fg3" : ""}`}>{name}</span>
  );

  if (p.view === "details") {
    return (
      <div
        {...common}
        className={`cv-row relative flex h-[36px] items-center rounded-[4px] text-[13px] ${stateCls}`}
        style={{ outline: drop.over ? "1px solid var(--sel-border)" : undefined }}
      >
        {p.dropLine && (
          <span
            className="pointer-events-none absolute left-1 right-1 z-10 h-[2px] rounded-full bg-[var(--accent)]"
            style={p.dropLine === "before" ? { top: -1 } : { bottom: -1 }}
          />
        )}
        {p.cols.map((c, i) => (
          <div
            key={c.id}
            className={`flex h-full shrink-0 items-center overflow-hidden px-2 ${c.align === "right" ? "justify-end tabular-nums" : ""} ${
              c.id === "name" ? "gap-2.5" : "text-fg2"
            }`}
            style={{ width: p.widths[i] }}
          >
            {c.id === "name" ? (
              <>
                {check}
                <span className="flex w-12 shrink-0 items-center justify-center">{e.kind === "playlist" || (e.kind === "bin" && e.bin.kind === "playlist") ? <FolderIcon size={22} special={e.kind === "playlist" ? e.playlist.special : undefined} /> : entryIcon(e, "s")}</span>
                {nameNode}
              </>
            ) : (
              <span className="truncate">{c.render?.(e, m)}</span>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (p.view === "tiles") {
    return (
      <div {...common} className={`relative flex h-[88px] w-[340px] items-center gap-3 rounded-[6px] p-2 ${stateCls}`}>
        {p.dropLine && <span className="pointer-events-none absolute bottom-1 top-1 z-10 w-[2px] rounded-full bg-[var(--accent)]" style={p.dropLine === "before" ? { left: -3 } : { right: -3 }} />}
        {check && <span className="absolute left-1.5 top-1.5 z-10">{check}</span>}
        <span className="flex w-[128px] shrink-0 items-center justify-center">{entryIcon(e, "t")}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {p.renaming ? nameNode : <span className={`line-clamp-2 text-[13px] leading-[18px] ${unavailable ? "italic text-fg3" : ""}`}>{name}</span>}
          <span className="truncate text-[12px] text-fg2">{entrySub(e, m)}</span>
          {e.kind === "video" && !unavailable && (
            <span className="truncate text-[12px] text-fg3">
              {formatDuration(e.item.durationSec)}
              {e.item.viewCount !== undefined ? ` · 조회수 ${formatCompact(e.item.viewCount)}회` : ""}
            </span>
          )}
        </div>
      </div>
    );
  }

  const large = p.view === "large";
  return (
    <div
      {...common}
      className={`relative flex flex-col items-center gap-1.5 rounded-[6px] p-2 ${stateCls}`}
      style={{ width: large ? 244 : 180 }}
    >
      {p.dropLine && <span className="pointer-events-none absolute bottom-2 top-2 z-10 w-[2px] rounded-full bg-[var(--accent)]" style={p.dropLine === "before" ? { left: -3 } : { right: -3 }} />}
      {check && <span className="absolute left-2 top-2 z-10">{check}</span>}
      <div data-part="icon" className="flex items-end justify-center" style={{ height: large ? 128 : 92 }}>
        {entryIcon(e, large ? "l" : "m")}
      </div>
      <div className="w-full text-center">
        {p.renaming ? (
          nameNode
        ) : (
          <span data-part="name" className={`line-clamp-2 break-words text-[12.5px] leading-[17px] ${unavailable ? "italic text-fg3" : ""}`}>{name}</span>
        )}
        {large && <span className="mt-0.5 block truncate text-[11.5px] text-fg3">{entrySub(e, m)}</span>}
      </div>
    </div>
  );
});

/* ───────────── 콘텐츠 뷰 ───────────── */

export function ContentView({ cmd }: { cmd: Commands }) {
  const m = useExplorer();
  const s = m.settings;
  const view = m.loc.kind === "home" && !m.globalSearch ? "details" : s.viewMode;
  const scrollRef = useRef<HTMLDivElement>(null);
  const clipboard = useAtomValue(clipboardAtom);
  const setHint = useSetAtom(dragHintAtom);
  const { group, cols } = useMemo(() => columnsFor(m), [m]);
  // macOS: 세부 정보 칸이 열려 있어도 앞쪽 열(이름, 채널, 길이 등)이 보이도록 이름 열을 줄인다
  const [paneW, setPaneW] = useState(0);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !isMac()) return;
    const measure = () => {
      el.style.setProperty("--pane-w", `${el.clientWidth}px`);
      setPaneW(el.clientWidth);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);
  const saved = (c: Col) => s.columnWidths[`${group}:${c.id}`];
  const front = cols.slice(0, cols.findIndex((c) => ["dur", "privacy", "location"].includes(c.id)) + 1);
  const room = paneW - 16 - front.reduce((a, c) => a + (c.id === "name" ? 0 : saved(c) ?? c.w), 0);
  const widths = cols.map((c) => saved(c) ?? (paneW && c.id === "name" ? Math.min(c.w, Math.max(200, room)) : c.w));
  const totalW = widths.reduce((a, b) => a + b, 0);

  const showNew = m.tab.renaming === "__new__";
  const entries = m.entries;
  const keyIndex = useMemo(() => new Map(entries.map((e, i) => [e.key, i])), [entries]);
  const cutKeys = useMemo(
    () => (clipboard?.mode === "cut" && clipboard.kind === "videos" ? new Set(clipboard.items.map((i) => `v:${i.id}`)) : new Set<string>()),
    [clipboard],
  );

  const reorderable =
    m.loc.kind === "playlist" && !m.readOnly && m.sort.key === "position" && m.sort.dir === "asc" && !m.search;
  const [dropIdx, setDropIdx] = useState<number | null>(null);
  const pendingSelect = useRef<string | null>(null);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // 위치 변경 시 스크롤 맨 위로
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [m.loc, m.tab.id]);

  // 선택/포커스 항목이 보이도록
  useEffect(() => {
    if (!m.tab.focus) return;
    const el = scrollRef.current?.querySelector(`[data-key="${CSS.escape(m.tab.focus)}"]`);
    (el as HTMLElement | null)?.scrollIntoView({ block: "nearest" });
  }, [m.tab.focus]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent, entry: Entry, index: number) => {
      if (m.tab.renaming && m.tab.renaming !== entry.key) m.setTab({ renaming: null });
      const key = entry.key;
      const sel = m.tab.sel;
      if (isSecondaryClick(e)) {
        if (!m.selSet.has(key)) m.setSelection([key], key, key);
        return;
      }
      if (e.button !== 0) return;
      pendingSelect.current = null;
      if (e.shiftKey) {
        const a = m.tab.anchor ? keyIndex.get(m.tab.anchor) ?? 0 : 0;
        const [lo, hi] = a < index ? [a, index] : [index, a];
        const range = entries.slice(lo, hi + 1).map((x) => x.key);
        const base = addKey(e) ? sel.filter((k) => !range.includes(k)) : [];
        m.setSelection([...base, ...range], m.tab.anchor ?? key, key);
      } else if (addKey(e) || (s.checkboxes && sel.length > 0 && e.pointerType === "touch")) {
        m.setSelection(m.selSet.has(key) ? sel.filter((k) => k !== key) : [...sel, key], key, key);
      } else if (m.selSet.has(key)) {
        pendingSelect.current = key; // 드래그가 아니면 클릭 시 단일 선택
      } else {
        m.setSelection([key], key, key);
      }
    },
    [m, keyIndex, entries, s.checkboxes],
  );

  const onClick = useCallback(
    (e: React.MouseEvent, entry: Entry) => {
      if (pendingSelect.current === entry.key && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        if (m.tab.sel.length > 1) m.setSelection([entry.key], entry.key, entry.key);
        else if (entry.kind === "playlist" && !entry.playlist.readOnly && m.tab.sel.length === 1 && e.detail === 1) {
          // 선택된 폴더 이름을 한 번 더 클릭하면 이름 바꾸기 (Windows 동작)
          const t = e.target as HTMLElement;
          if (t.classList.contains("truncate") || t.classList.contains("line-clamp-2")) {
            const k = entry.key;
            setTimeout(() => {
              if (pendingSelect.current === k) m.setTab({ renaming: k });
            }, 550);
          }
        }
      }
    },
    [m],
  );

  const onToggleCheck = useCallback(
    (entry: Entry) => {
      const sel = m.tab.sel;
      m.setSelection(m.selSet.has(entry.key) ? sel.filter((k) => k !== entry.key) : [...sel, entry.key], entry.key, entry.key);
    },
    [m],
  );

  const onDragStart = useCallback(
    (e: React.DragEvent, entry: Entry) => {
      pendingSelect.current = null;
      let chosen = m.selSet.has(entry.key) ? m.selected : [entry];
      if (!m.selSet.has(entry.key)) m.setSelection([entry.key], entry.key, entry.key);
      chosen = chosen.filter((x) => x.kind === entry.kind);
      const vids = chosen.filter((x): x is Extract<Entry, { kind: "video" }> => x.kind === "video").map((x) => x.item);
      const pls = chosen.filter((x): x is Extract<Entry, { kind: "playlist" }> => x.kind === "playlist").map((x) => x.playlist);
      if (vids.length) {
        const src = vids[0].playlistId;
        dnd.set({
          kind: "videos",
          items: vids,
          sourceId: src,
          sourceReadOnly: src === m.likesId || (m.current?.id === src && !!m.current.readOnly) || m.globalSearch,
        });
        e.dataTransfer.setData("text/plain", vids.map((v) => videoUrl(v.videoId)).join("\n"));
        e.dataTransfer.setData("text/uri-list", vids.map((v) => videoUrl(v.videoId)).join("\r\n"));
      } else if (pls.length) {
        dnd.set({ kind: "playlists", playlists: pls });
        e.dataTransfer.setData("text/plain", pls.map((p) => playlistUrl(p.id)).join("\n"));
      }
      e.dataTransfer.setData(DND_MIME, "1");
      e.dataTransfer.effectAllowed = "copyMove";

      // 드래그 이미지 (썸네일 + 개수 배지)
      const ghost = document.createElement("div");
      const thumb = vids[0]?.thumbnail;
      ghost.style.cssText =
        "position:fixed;top:-1000px;left:-1000px;width:120px;height:68px;border-radius:6px;overflow:visible;background:#ddd center/cover no-repeat;box-shadow:0 4px 12px rgba(0,0,0,.3);";
      if (thumb) ghost.style.backgroundImage = `url(${thumb})`;
      else ghost.style.background = "linear-gradient(#ffd96a,#f7b52c)";
      const count = vids.length || pls.length;
      if (count > 1) {
        const badge = document.createElement("div");
        badge.textContent = String(count);
        badge.style.cssText =
          "position:absolute;right:-8px;bottom:-8px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--drag-badge);color:#fff;font:600 12px/22px var(--font);text-align:center;border:2px solid #fff;";
        ghost.appendChild(badge);
      }
      document.body.appendChild(ghost);
      e.dataTransfer.setDragImage(ghost, 60, 34);
      setTimeout(() => ghost.remove(), 0);
    },
    [m],
  );

  const onRowDragOver = useCallback(
    (e: React.DragEvent, index: number) => {
      if (m.loc.kind !== "playlist" || m.readOnly) return;
      const payload = dnd.get();
      const external = !payload;
      if (payload?.kind === "playlists") return;
      const same = payload?.kind === "videos" && payload.sourceId === m.loc.id;
      if (same && !reorderable) return;
      if (!same && !external && payload && dropEffectFor(payload, m.loc.id, e) === "none") return;
      e.preventDefault();
      e.stopPropagation();
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const after = view === "details" ? e.clientY > rect.top + rect.height / 2 : e.clientX > rect.left + rect.width / 2;
      const idx = reorderable ? index + (after ? 1 : 0) : null;
      setDropIdx(idx);
      const eff = same ? "move" : external ? "copy" : dropEffectFor(payload, m.loc.id, e);
      e.dataTransfer.dropEffect = eff === "none" ? "none" : eff;
      setHint({
        x: e.clientX,
        y: e.clientY,
        text: same ? `${idx !== null ? idx + 1 : ""}번째로 이동` : `${eff === "move" ? "→ 이동" : "+ 복사"}: ${m.locTitle}`,
      });
    },
    [m, reorderable, view, setHint],
  );

  const onContainerDragOver = (e: React.DragEvent) => {
    if (m.loc.kind !== "playlist" || m.readOnly) return;
    const payload = dnd.get();
    if (payload?.kind === "playlists") return;
    if (!payload && !e.dataTransfer.types.includes("text/uri-list") && !e.dataTransfer.types.includes("text/plain")) return;
    const same = payload?.kind === "videos" && payload.sourceId === m.loc.id;
    if (same && !reorderable) return;
    e.preventDefault();
    if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.dropzone) {
      setDropIdx(reorderable ? entries.length : null);
      const eff = same ? "move" : !payload ? "copy" : dropEffectFor(payload, m.loc.id, e);
      e.dataTransfer.dropEffect = eff === "none" ? "none" : eff;
      setHint({ x: e.clientX, y: e.clientY, text: same ? "맨 끝으로 이동" : `${eff === "move" ? "→ 이동" : "+ 복사"}: ${m.locTitle}` });
    }
  };

  const onContainerDrop = async (e: React.DragEvent) => {
    if (m.loc.kind !== "playlist" || m.readOnly) return;
    e.preventDefault();
    const idx = dropIdx;
    setDropIdx(null);
    setHint(null);
    const payload = dnd.get();
    dnd.set(null);
    const pid = m.loc.id;
    if (!payload) {
      const text = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
      const ids = extractVideoIds(text);
      if (!ids.length) return;
      const infos = await cmd.ops.backend.lookupVideos(ids);
      if (infos.length) await cmd.putVideos(pid, infos, "add", idx ?? undefined);
      return;
    }
    if (payload.kind !== "videos") return;
    if (payload.sourceId === pid) {
      if (idx === null) return;
      await cmd.ops.moveWithin(pid, payload.items, idx);
    } else {
      const eff = dropEffectFor(payload, pid, e);
      if (eff === "none") return;
      await cmd.putVideos(pid, payload.items, eff, idx ?? undefined);
    }
  };

  /* ───── 드래그 선택 상자 ───── */
  const onBackgroundPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || isSecondaryClick(e)) return;
    if ((e.target as HTMLElement).closest("[data-key], [data-col-header], button, input")) return;
    if (m.tab.renaming) m.setTab({ renaming: null });
    const container = scrollRef.current!;
    const startScroll = container.scrollTop;
    const sx = e.clientX;
    const sy = e.clientY;
    const additive = addKey(e) || e.shiftKey;
    const base = additive ? m.tab.sel : [];
    if (!additive) m.setSelection([], null, null);
    let lastY = sy;
    let raf = 0;
    let moved = false;
    const items = () => Array.from(container.querySelectorAll<HTMLElement>("[data-key]"));
    const update = (cx: number, cy: number) => {
      const dy = container.scrollTop - startScroll;
      const top = Math.min(sy - dy, cy);
      const bottom = Math.max(sy - dy, cy);
      const left = Math.min(sx, cx);
      const right = Math.max(sx, cx);
      if (!moved && Math.abs(cx - sx) < 4 && Math.abs(cy - sy) < 4) return;
      moved = true;
      const cr = container.getBoundingClientRect();
      setMarquee({ x: left - cr.left, y: top - cr.top + container.scrollTop, w: right - left, h: bottom - top });
      const hit: string[] = [];
      for (const el of items()) {
        const r = el.getBoundingClientRect();
        if (r.right > left && r.left < right && r.bottom > top && r.top < bottom) hit.push(el.dataset.key!);
      }
      const next = additive ? Array.from(new Set([...base, ...hit])) : hit;
      m.setSelection(next, next[0] ?? null, next[next.length - 1] ?? null);
    };
    const tick = () => {
      const cr = container.getBoundingClientRect();
      if (lastY < cr.top + 24) container.scrollTop -= 14;
      else if (lastY > cr.bottom - 24) container.scrollTop += 14;
      raf = requestAnimationFrame(tick);
    };
    let lastX = sx;
    const move = (ev: PointerEvent) => {
      lastX = ev.clientX;
      lastY = ev.clientY;
      update(ev.clientX, ev.clientY);
      if (!raf && moved) raf = requestAnimationFrame(tick);
    };
    const onScroll = () => update(lastX, lastY);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      container.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      setMarquee(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    container.addEventListener("scroll", onScroll);
  };

  /* ───── 열 너비 조절 ───── */
  const startColResize = (i: number) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const sx = e.clientX;
    const w0 = widths[i];
    const id = `${group}:${cols[i].id}`;
    const move = (ev: PointerEvent) => {
      m.setSettings({ columnWidths: { ...s.columnWidths, [id]: Math.max(48, w0 + ev.clientX - sx) } });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  /* ───── 상태 표시 ───── */
  const loading =
    (m.loc.kind === "playlist" && (m.itemsLoading || m.currentLoading)) || (m.loc.kind === "library" && m.playlistsLoading);
  const error = m.loc.kind === "playlist" ? m.itemsError : m.loc.kind === "library" ? m.playlistsError : null;

  let empty: React.ReactNode = null;
  if (!loading && !error && entries.length === 0 && !showNew) {
    if (m.search) empty = m.indexing ? null : "검색 결과가 없습니다.";
    else if (m.loc.kind === "recycle")
      empty = (
        <span className="flex flex-col items-center gap-3">
          <RecycleBinIcon size={64} />
          휴지통이 비어 있습니다.
        </span>
      );
    else if (m.loc.kind === "playlist")
      empty = m.currentNotFound ? "플레이리스트를 찾을 수 없습니다. 삭제되었거나 비공개일 수 있습니다." : "이 플레이리스트는 비어 있습니다.";
    else if (m.loc.kind === "library") empty = `플레이리스트가 없습니다. ${say("'새로 만들기'", "파일 메뉴의 '새로운 플레이리스트'")}로 첫 플레이리스트를 만들어 보세요.`;
  }

  const newEntry: Entry | null = showNew
    ? {
        kind: "playlist",
        key: "__new__",
        playlist: {
          id: "__new__",
          title: "새 플레이리스트",
          description: "",
          privacy: "private",
          itemCount: 0,
          publishedAt: new Date().toISOString(),
          channelId: "",
          channelTitle: "",
        } as Playlist,
      }
    : null;
  const list = newEntry ? [newEntry, ...entries] : entries;

  const sortBy = (k?: SortKey) => {
    if (!k) return;
    m.setSort({ key: k, dir: m.sort.key === k && m.sort.dir === "asc" ? "desc" : "asc" });
  };

  return (
    <div
      ref={scrollRef}
      data-content-view
      tabIndex={0}
      className="scroll relative h-full outline-none"
      style={{ background: "var(--surface)" }}
      onPointerDown={onBackgroundPointerDown}
      onContextMenu={(e) => {
        if ((e.target as HTMLElement).closest("[data-key]")) return;
        e.preventDefault();
        m.setSelection([], null, null);
        cmd.showContextMenu(e, null);
      }}
      onDragOver={onContainerDragOver}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDropIdx(null);
          setHint(null);
        }
      }}
      onDrop={onContainerDrop}
      onDragEnd={() => {
        setDropIdx(null);
        dnd.set(null);
      }}
      onWheel={(e) => {
        if (!e.ctrlKey) return;
        e.preventDefault();
        const order = ["details", "tiles", "medium", "large"] as const;
        const i = order.indexOf(s.viewMode);
        const next = order[Math.max(0, Math.min(order.length - 1, i + (e.deltaY < 0 ? 1 : -1)))];
        if (next !== s.viewMode) m.setSettings({ viewMode: next });
      }}
      role="listbox"
      aria-multiselectable
      aria-label={m.locTitle}
    >
      {m.globalSearch && m.indexing && (
        <div className="sticky top-0 z-20 flex items-center gap-2 border-b border-[var(--stroke)] px-4 py-2 text-[12px] text-fg2" style={{ background: "var(--surface-2)" }}>
          <Spinner size={14} /> 모든 플레이리스트를 검색하는 중... ({m.indexProgress.loaded}/{m.indexProgress.total})
        </div>
      )}

      {view === "details" && (
        <div
          data-col-header
          className="sticky top-0 z-10 flex h-8 items-stretch border-b border-[var(--stroke)] text-[12px] text-fg2"
          style={{ background: "var(--surface)", minWidth: totalW + 16 }}
        >
          <div className="w-2 shrink-0" />
          {cols.map((c, i) => (
            <div
              key={c.id}
              className={`group relative flex shrink-0 items-center px-2 hover:bg-[var(--hover)] ${c.align === "right" ? "justify-end" : ""}`}
              style={{ width: widths[i] }}
              onClick={() => sortBy(c.sort)}
              role="columnheader"
              aria-sort={m.sort.key === c.sort ? (m.sort.dir === "asc" ? "ascending" : "descending") : undefined}
            >
              <span className="truncate">{c.label}</span>
              {c.sort && m.sort.key === c.sort && (
                <span className="absolute left-1/2 top-0 -translate-x-1/2 text-fg3">
                  {m.sort.dir === "asc" ? <ChevronUp12Regular /> : <ChevronDown12Regular />}
                </span>
              )}
              <span
                className="absolute right-0 top-1.5 bottom-1.5 w-[5px] cursor-col-resize border-r border-[var(--stroke)] group-hover:border-[var(--stroke-2)]"
                onPointerDown={startColResize(i)}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          ))}
        </div>
      )}

      {loading && (
        <div className="p-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex h-9 items-center gap-3 px-2">
              <div className="skeleton h-[27px] w-12 rounded-[3px]" />
              <div className="skeleton h-3 rounded" style={{ width: `${30 + ((i * 37) % 40)}%` }} />
            </div>
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="flex flex-col items-center gap-3 p-12 text-center text-fg2">
          <div>{friendlyError(error)}</div>
          <Button className="min-w-[96px]" icon={<ArrowClockwise16Regular />} onClick={m.refresh}>
            다시 시도
          </Button>
        </div>
      )}

      {empty && <div className="flex justify-center p-16 text-center text-[13px] text-fg3">{empty}</div>}

      {!loading && !error && list.length > 0 && (
        <div
          data-dropzone="1"
          className={view === "details" ? "flex flex-col px-2 py-1" : "flex flex-wrap content-start gap-1 p-3"}
          style={view === "details" ? { minWidth: totalW + 16 } : undefined}
        >
          {list.map((e, i) => {
            const idx = newEntry ? i - 1 : i;
            const line =
              dropIdx === null || e.kind !== "video"
                ? null
                : dropIdx === idx
                  ? "before"
                  : dropIdx === entries.length && idx === entries.length - 1
                    ? "after"
                    : null;
            return (
              <Item
                key={e.key}
                entry={e}
                index={idx}
                view={view}
                selected={m.selSet.has(e.key)}
                focused={m.tab.focus === e.key && m.tab.sel.length > 1}
                cut={cutKeys.has(e.key)}
                renaming={m.tab.renaming === e.key}
                checkboxes={s.checkboxes}
                cols={cols}
                widths={widths}
                m={m}
                cmd={cmd}
                dropLine={line}
                onPointerDown={onPointerDown}
                onClick={onClick}
                onDragStart={onDragStart}
                onRowDragOver={onRowDragOver}
                onToggleCheck={onToggleCheck}
              />
            );
          })}
          <div data-dropzone="1" className={view === "details" ? "h-16" : "h-16 w-full"} />
        </div>
      )}

      {marquee && (
        <div
          className="pointer-events-none absolute z-30 border"
          style={{
            left: marquee.x,
            top: marquee.y,
            width: marquee.w,
            height: marquee.h,
            background: "var(--marquee)",
            borderColor: "var(--marquee-border)",
          }}
        />
      )}
    </div>
  );
}
