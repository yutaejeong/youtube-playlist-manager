"use client";

import { DataBarVertical16Regular, Search20Regular, WeatherMoon16Regular, WeatherSunny16Regular } from "@fluentui/react-icons";
import { useAtom, useAtomValue, useStore } from "jotai";
import { useEffect, useState } from "react";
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
import { showWindow } from "./nav";
import { TASKBAR_H } from "./Window";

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

function TaskButton({ id, label, icon, running }: { id: WinId; label: string; icon: React.ReactNode; running: boolean }) {
  const store = useStore();
  const [wins, setWins] = useAtom(windowsAtom);
  const focused = useAtomValue(focusedWinAtom);
  const w = wins[id];
  const active = running && w.open && !w.min && focused === id;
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
      {running && w.open && (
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
      className="acrylic fixed inset-x-0 bottom-0 z-[800] flex items-center border-t border-white/40 px-2 dark:border-white/10"
      style={{ height: TASKBAR_H, background: "var(--taskbar)" }}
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
        <TaskButton id="explorer" label="YouTube 탐색기" icon={<AppIcon size={24} />} running />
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
