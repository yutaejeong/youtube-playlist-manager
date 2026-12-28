"use client";

import {
  ChevronDown12Regular,
  ChevronRight12Regular,
  FolderOpen20Regular,
  Pin12Filled,
  PinOff20Regular,
  Play20Regular,
  TabAdd20Regular,
  WindowNew20Regular,
  Video20Regular,
  DataBarVertical20Regular,
  Delete20Regular,
  Folder20Regular,
} from "@fluentui/react-icons";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { useContextMenu } from "@/hooks/ui";
import { formatDate, formatNumber } from "@/lib/format";
import { getQuotaUsed, subscribeQuota } from "@/lib/quota";
import type { Playlist } from "@/lib/types";
import { recentAtom, sessionAtom } from "@/store/atoms";
import { FolderIcon, Thumb } from "../icons";
import type { Commands } from "./commands";
import { useExplorer } from "./model";
import { useDropTarget } from "./NavPane";

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="mb-4">
      <button className="mb-1 flex items-center gap-1.5 rounded-[4px] px-1.5 py-1 text-[13px] font-semibold hover:bg-[var(--hover)]" onClick={() => setOpen((v) => !v)}>
        {open ? <ChevronDown12Regular /> : <ChevronRight12Regular />}
        {title}
      </button>
      {open && children}
    </section>
  );
}

function QuickTile({ p, cmd, pinned }: { p: Playlist; cmd: Commands; pinned: boolean }) {
  const m = useExplorer();
  const menu = useContextMenu();
  const drop = useDropTarget(cmd, p);
  return (
    <button
      className={`flex w-[260px] items-center gap-3 rounded-[6px] p-2 text-left ${drop.over ? "bg-[var(--sel-hover)]" : "hover:bg-[var(--hover)]"}`}
      onDoubleClick={() => m.navigate({ kind: "playlist", id: p.id })}
      onClick={(e) => e.detail === 1 && (e.currentTarget as HTMLElement).focus()}
      onKeyDown={(e) => e.key === "Enter" && m.navigate({ kind: "playlist", id: p.id })}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        menu.open(e, [
          { label: "열기", icon: <FolderOpen20Regular />, onClick: () => m.navigate({ kind: "playlist", id: p.id }) },
          { label: "새 탭에서 열기", icon: <TabAdd20Regular />, onClick: () => m.navigate({ kind: "playlist", id: p.id }, { newTab: true }) },
      { label: "새 창에서 열기", icon: <WindowNew20Regular />, onClick: () => m.navigate({ kind: "playlist", id: p.id }, { newWindow: true }) },
          {
            label: "모두 재생",
            icon: <Play20Regular />,
            onClick: async () => cmd.play((await cmd.ops.ensureItems(p.id)).filter((i) => !i.unavailable), 0, p.title),
          },
          ...(pinned ? [{ label: "즐겨찾기에서 제거", icon: <PinOff20Regular />, onClick: () => cmd.togglePin(p) }] : [{ label: "즐겨찾기에 고정", icon: <Pin12Filled />, onClick: () => cmd.togglePin(p) }]),
        ]);
      }}
      title={`${p.title} (두 번 클릭하여 열기)`}
      {...drop.props}
    >
      <FolderIcon size={48} thumb={p.thumbnail} special={p.special} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px]">{p.title}</span>
        <span className="flex items-center gap-1 text-[12px] text-fg3">
          {pinned && <Pin12Filled />} 동영상 {formatNumber(p.itemCount)}개
        </span>
      </span>
    </button>
  );
}

function Stat({ icon, label, value, sub, bar }: { icon: React.ReactNode; label: string; value: string; sub?: string; bar?: number }) {
  return (
    <div className="flex min-w-[220px] flex-1 items-center gap-3 rounded-[6px] border border-[var(--stroke-soft)] bg-[var(--card)] p-3">
      <span className="text-accent">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] text-fg2">{label}</span>
        <span className="block font-display text-[18px] font-semibold leading-6">{value}</span>
        {bar !== undefined && (
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--stroke-2)]">
            <span
              className="block h-full rounded-full"
              style={{ width: `${Math.min(100, bar * 100)}%`, background: bar > 0.9 ? "var(--danger)" : "var(--accent)" }}
            />
          </span>
        )}
        {sub && <span className="mt-1 block text-[11.5px] text-fg3">{sub}</span>}
      </span>
    </div>
  );
}

export function useQuota() {
  const mode = useAtomValue(sessionAtom)?.mode ?? "google";
  const [used, setUsed] = useState(0);
  useEffect(() => {
    setUsed(getQuotaUsed(mode));
    return subscribeQuota((u, m) => m === mode && setUsed(u));
  }, [mode]);
  return used;
}

export function HomeView({ cmd }: { cmd: Commands }) {
  const m = useExplorer();
  const recent = useAtomValue(recentAtom)[m.mode] ?? [];
  const used = useQuota();
  const pinned = cmd.myPins
    .map((id) => m.playlists?.find((p) => p.id === id) ?? (id === m.likesId ? m.likesPlaylist : undefined))
    .filter(Boolean) as Playlist[];
  const suggestions = (m.playlists ?? []).filter((p) => !cmd.myPins.includes(p.id)).slice(0, Math.max(0, 8 - pinned.length));
  const totalVideos = (m.playlists ?? []).reduce((s, p) => s + p.itemCount, 0);
  const quota = m.settings.dailyQuota;

  return (
    <div className="scroll h-full px-5 py-4" style={{ background: "var(--surface)" }} onContextMenu={(e) => { e.preventDefault(); cmd.showContextMenu(e, null); }}>
      <div className="mb-5 flex flex-wrap gap-2">
        <Stat icon={<Folder20Regular />} label="플레이리스트" value={`${formatNumber(m.playlists?.length ?? 0)}개`} />
        <Stat icon={<Video20Regular />} label="담긴 동영상" value={`${formatNumber(totalVideos)}개`} />
        <Stat icon={<Delete20Regular />} label="휴지통" value={`${formatNumber(m.bin.length)}개`} sub={m.bin.length ? "실수로 지운 항목을 복원할 수 있어요" : undefined} />
        <Stat
          icon={<DataBarVertical20Regular />}
          label={m.mode === "demo" ? "API 할당량 (데모 시뮬레이션)" : "오늘 API 할당량"}
          value={`${formatNumber(Math.max(0, quota - used))} 남음`}
          sub={`${formatNumber(used)} / ${formatNumber(quota)} 단위 사용 · 태평양 시간 자정에 초기화`}
          bar={used / quota}
        />
      </div>

      <Section title="즐겨찾기">
        <div className="flex flex-wrap gap-1">
          {pinned.map((p) => (
            <QuickTile key={p.id} p={p} cmd={cmd} pinned />
          ))}
          {suggestions.map((p) => (
            <QuickTile key={p.id} p={p} cmd={cmd} pinned={false} />
          ))}
          {m.likesPlaylist && !cmd.myPins.includes(m.likesPlaylist.id) && <QuickTile p={m.likesPlaylist} cmd={cmd} pinned={false} />}
        </div>
        {pinned.length === 0 && (
          <div className="mt-2 px-2 text-[12px] text-fg3">자주 쓰는 플레이리스트를 마우스 오른쪽 버튼으로 클릭해 &apos;즐겨찾기에 고정&apos;하면 여기와 탐색 창에 표시됩니다.</div>
        )}
      </Section>

      <Section title="최근 항목">
        {recent.length === 0 ? (
          <div className="px-2 text-[12px] text-fg3">최근에 연 플레이리스트와 재생한 동영상이 여기에 표시됩니다.</div>
        ) : (
          <div className="flex flex-col">
            <div className="flex h-8 items-center border-b border-[var(--stroke)] px-2 text-[12px] text-fg2">
              <span className="flex-1">이름</span>
              <span className="hidden w-[180px] sm:block">위치</span>
              <span className="w-[150px] shrink-0 sm:w-[170px]">사용한 날짜</span>
            </div>
            {recent.slice(0, 15).map((r) => (
              <button
                key={`${r.playlistId}-${r.videoId ?? ""}-${r.at}`}
                className="flex h-9 items-center rounded-[4px] px-2 text-left text-[13px] hover:bg-[var(--hover)]"
                onDoubleClick={() => m.navigate({ kind: "playlist", id: r.playlistId })}
                title="두 번 클릭하여 열기"
              >
                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                  {r.videoId ? (
                    <span className="w-12 shrink-0">
                      <Thumb src={r.thumbnail} rounded={3} showDuration={false} />
                    </span>
                  ) : (
                    <span className="flex w-12 shrink-0 justify-center">
                      <FolderIcon size={22} />
                    </span>
                  )}
                  <span className="truncate">{r.title}</span>
                </span>
                <span className="hidden w-[180px] truncate text-fg2 sm:block">{r.videoId ? m.titles.get(r.playlistId) ?? "" : "내 플레이리스트"}</span>
                <span className="w-[150px] shrink-0 truncate text-fg2 sm:w-[170px]">{formatDate(r.at)}</span>
              </button>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
