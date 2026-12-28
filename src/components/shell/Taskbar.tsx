"use client";

import { DataBarVertical16Regular, Search20Regular, WeatherMoon16Regular, WeatherSunny16Regular } from "@fluentui/react-icons";
import { useAtom, useAtomValue, useStore } from "jotai";
import { useEffect, useRef, useState } from "react";
import { Dismiss12Regular, Dismiss20Regular, WindowNew20Regular } from "@fluentui/react-icons";
import { useContextMenu } from "@/hooks/ui";
import { formatNumber } from "@/lib/format";
import {
  focusedWinAtom,
  playerAtom,
  settingsAtom,
  startMenuOpenAtom,
  windowsAtom,
  type WinId,
} from "@/store/atoms";
import { useQuota } from "../explorer/HomeView";
import { AppIcon, PlayerAppIcon, StartIcon } from "../icons";
import { destroyExplorerWindow, openExplorerWindow, showExplorer, showWindow } from "./nav";
import { useWindowMeta } from "./winMeta";

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  const ampm = now.getHours() < 12 ? "오전" : "오후";
  const h = now.getHours() % 12 || 12;
  return (
    <div className="flex flex-col items-end px-2 text-[12px] leading-4" title={now.toLocaleDateString("ko-KR", { dateStyle: "full" })}>
      <span>
        {ampm} {h}:{now.getMinutes().toString().padStart(2, "0")}
      </span>
      <span>
        {now.getFullYear()}-{(now.getMonth() + 1).toString().padStart(2, "0")}-{now.getDate().toString().padStart(2, "0")}
      </span>
    </div>
  );
}

function WindowListItem({ id, onPick }: { id: WinId; onPick: () => void }) {
  const store = useStore();
  const meta = useWindowMeta(id);
  const focused = useAtomValue(focusedWinAtom) === id;
  return (
    <div
      className={`group flex w-[220px] flex-col overflow-hidden max-sm:w-full rounded-[6px] border ${focused ? "border-[var(--sel-border)]" : "border-transparent"} hover:bg-[var(--hover)]`}
    >
      <div className="flex h-8 items-center gap-2 pl-2.5 pr-1 text-[12px]">
        {meta.icon}
        <button className="min-w-0 flex-1 truncate text-left" onClick={onPick}>
          {meta.title}
          {meta.tabs > 1 && <span className="ml-1 text-fg3">· 탭 {meta.tabs}개</span>}
        </button>
        <button
          className="flex h-6 w-6 items-center justify-center rounded-[4px] opacity-0 hover:bg-[#c42b1c] hover:text-white group-hover:opacity-100"
          aria-label={`${meta.title} 창 닫기`}
          onClick={() => destroyExplorerWindow(store, id)}
        >
          <Dismiss12Regular />
        </button>
      </div>
      <button className="mx-2 mb-2 flex h-[96px] items-center justify-center rounded-[4px] max-sm:hidden" style={{ background: "var(--surface)" }} onClick={onPick} tabIndex={-1} aria-hidden>
        <AppIcon size={40} />
      </button>
    </div>
  );
}

/** 탐색기 창이 여러 개면 묶어서 보여 주는 작업 표시줄 단추 */
function ExplorerTaskButton() {
  const store = useStore();
  const [wins, setWins] = useAtom(windowsAtom);
  const focused = useAtomValue(focusedWinAtom);
  const menu = useContextMenu();
  const [list, setList] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const ids = Object.keys(wins)
    .filter((id) => wins[id].kind === "explorer" && wins[id].open)
    .sort((a, b) => wins[b].z - wins[a].z);
  const active = !!focused && ids.includes(focused) && !wins[focused].min;

  useEffect(() => {
    if (!list) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setList(false);
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [list]);
  useEffect(() => {
    if (ids.length < 2) setList(false);
  }, [ids.length]);

  return (
    <div ref={ref} className="relative">
      <button
        className={`relative flex h-10 w-10 items-center justify-center rounded-[4px] transition-colors hover:bg-white/50 dark:hover:bg-white/10 ${active ? "bg-white/60 dark:bg-white/[.08]" : ""}`}
        title={ids.length > 1 ? `YouTube 탐색기 (창 ${ids.length}개)` : "YouTube 탐색기"}
        aria-label="YouTube 탐색기"
        onClick={() => {
          if (ids.length === 0) return void showExplorer(store);
          if (ids.length > 1) return setList((v) => !v);
          const id = ids[0];
          if (active) setWins((x) => ({ ...x, [id]: { ...x[id], min: true } }));
          else showWindow(store, id);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          menu.open({ clientX: r.left, clientY: r.top - 120 }, [
            { label: "새 창", icon: <WindowNew20Regular />, onClick: () => openExplorerWindow(store) },
            {
              label: ids.length > 1 ? "모든 창 닫기" : "창 닫기",
              icon: <Dismiss20Regular />,
              disabled: !ids.length,
              onClick: () => ids.forEach((id) => destroyExplorerWindow(store, id)),
            },
          ]);
        }}
      >
        {ids.length > 1 && (
          // 창이 여러 개일 때 Windows처럼 겹친 느낌
          <span className="absolute inset-[5px] translate-x-[3px] -translate-y-[1px] rounded-[4px] bg-white/30 dark:bg-white/[.06]" aria-hidden />
        )}
        <span className="relative">
          <AppIcon size={24} />
        </span>
        {ids.length > 0 && (
          <span
            className="absolute bottom-0.5 left-1/2 h-[3px] -translate-x-1/2 rounded-full transition-all"
            style={{ width: active ? 16 : 6, background: active ? "var(--accent)" : "var(--text-3)" }}
          />
        )}
      </button>
      {list && (
        <div className="absolute bottom-[calc(100%+10px)] left-1/2 z-[1000] -translate-x-1/2 max-sm:fixed max-sm:left-2 max-sm:right-2 max-sm:translate-x-0">
          <div
            className="menu !relative flex gap-1 !p-1.5 max-sm:flex-col"
            style={{ animation: "start-in .2s cubic-bezier(.1,.9,.2,1)" }}
            role="menu"
            aria-label="열린 탐색기 창"
          >
            {ids.map((id) => (
              <WindowListItem
                key={id}
                id={id}
                onPick={() => {
                  setList(false);
                  showWindow(store, id);
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TaskButton({ id, label, icon, running }: { id: WinId; label: string; icon: React.ReactNode; running: boolean }) {
  const store = useStore();
  const [wins, setWins] = useAtom(windowsAtom);
  const focused = useAtomValue(focusedWinAtom);
  const w = wins[id];
  const active = running && !!w?.open && !w.min && focused === id;
  return (
    <button
      className={`relative flex h-10 w-10 items-center justify-center rounded-[4px] transition-colors hover:bg-white/50 dark:hover:bg-white/10 ${active ? "bg-white/60 dark:bg-white/[.08]" : ""}`}
      title={label}
      aria-label={label}
      onClick={() => {
        if (active) setWins((x) => ({ ...x, [id]: { ...x[id], min: true } }));
        else showWindow(store, id);
      }}
    >
      {icon}
      {running && w?.open && (
        <span
          className="absolute bottom-0.5 left-1/2 h-[3px] -translate-x-1/2 rounded-full transition-all"
          style={{ width: active ? 16 : 6, background: active ? "var(--accent)" : "var(--text-3)" }}
        />
      )}
    </button>
  );
}

export function Taskbar({ onSearch }: { onSearch: () => void }) {
  const [startOpen, setStartOpen] = useAtom(startMenuOpenAtom);
  const player = useAtomValue(playerAtom);
  const [settings, setSettings] = useAtom(settingsAtom);
  const [wins, setWins] = useAtom(windowsAtom);
  const used = useQuota();
  const isDark = typeof document !== "undefined" && document.documentElement.classList.contains("dark");
  const left = Math.max(0, settings.dailyQuota - used);

  return (
    <footer
      data-taskbar
      className="acrylic fixed inset-x-0 bottom-0 z-[800] flex items-center border-t border-white/40 dark:border-white/10"
      style={{
        height: "var(--taskbar-h)",
        paddingBottom: "var(--sab)",
        paddingLeft: "max(8px, var(--sal))",
        paddingRight: "max(8px, var(--sar))",
        background: "var(--taskbar)",
      }}
    >
      <div className="hidden flex-1 items-center md:flex">
        <div className="flex items-center gap-2 rounded-[4px] px-2 py-1 text-[12px] hover:bg-white/50 dark:hover:bg-white/10" title="오늘 남은 YouTube API 할당량">
          <DataBarVertical16Regular className="text-accent" />
          <span className="leading-4">
            <span className="block font-semibold">{formatNumber(left)}</span>
            <span className="block text-fg2">API 할당량</span>
          </span>
        </div>
      </div>
      <div className="flex flex-1 items-center justify-start gap-1 md:flex-none md:justify-center">
        <button
          className={`flex h-10 w-10 items-center justify-center rounded-[4px] hover:bg-white/50 dark:hover:bg-white/10 ${startOpen ? "bg-white/60 dark:bg-white/[.08]" : ""}`}
          aria-label="시작"
          title="시작"
          data-start-button
          onClick={() => setStartOpen((v) => !v)}
        >
          <StartIcon size={24} />
        </button>
        <button className="flex h-10 w-10 items-center justify-center rounded-[4px] hover:bg-white/50 dark:hover:bg-white/10" aria-label="검색" title="검색" onClick={onSearch}>
          <Search20Regular />
        </button>
        <ExplorerTaskButton />
        {player && <TaskButton id="player" label="미디어 플레이어" icon={<PlayerAppIcon size={24} />} running />}
      </div>
      <div className="flex flex-1 items-center justify-end gap-1">
        <button
          className="flex h-10 w-9 items-center justify-center rounded-[4px] hover:bg-white/50 dark:hover:bg-white/10"
          title={isDark ? "밝은 테마" : "어두운 테마"}
          aria-label="테마 전환"
          onClick={() => setSettings({ theme: isDark ? "light" : "dark" })}
        >
          {isDark ? <WeatherSunny16Regular /> : <WeatherMoon16Regular />}
        </button>
        <div className="rounded-[4px] hover:bg-white/50 dark:hover:bg-white/10">
          <Clock />
        </div>
        <button
          className="ml-1 h-10 w-2 border-l border-black/10 hover:bg-white/50 dark:border-white/10"
          title="바탕 화면 보기"
          aria-label="바탕 화면 보기"
          onClick={() => {
            const anyOpen = Object.values(wins).some((w) => w.open && !w.min);
            setWins((w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, { ...v, min: anyOpen ? true : false }])) as typeof w);
          }}
        />
      </div>
    </footer>
  );
}
