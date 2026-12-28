"use client";

import { Grid16Regular, TextBulletListLtr16Regular } from "@fluentui/react-icons";
import { formatNumber, formatTotalDuration } from "@/lib/format";
import { useQuota } from "./HomeView";
import { useExplorer } from "./model";

export function StatusBar() {
  const m = useExplorer();
  const used = useQuota();
  const quota = m.settings.dailyQuota;
  const vids = m.selectedVideos;
  const selDur = vids.reduce((s, v) => s + (v.durationSec ?? 0), 0);
  const allDur =
    m.loc.kind === "playlist" && m.items ? m.items.reduce((s, v) => s + (v.durationSec ?? 0), 0) : 0;
  const shown = m.entries.length;
  const remainPct = Math.max(0, 1 - used / quota);

  return (
    <div className="flex h-7 shrink-0 items-center gap-3 px-3 text-[12px] text-fg2" style={{ background: "var(--surface)" }}>
      {m.loc.kind !== "home" || m.globalSearch ? (
        <>
          <span>
            {m.search && shown !== m.totalCount && !m.globalSearch
              ? `${formatNumber(m.totalCount)}개 중 ${formatNumber(shown)}개 항목`
              : `${formatNumber(shown)}개 항목`}
          </span>
          {m.selected.length > 0 && (
            <>
              <span className="h-3 w-px bg-[var(--stroke-2)]" />
              <span>
                {formatNumber(m.selected.length)}개 항목 선택함{selDur ? `  ${formatTotalDuration(selDur)}` : ""}
              </span>
            </>
          )}
          {!m.selected.length && allDur > 0 && (
            <>
              <span className="h-3 w-px bg-[var(--stroke-2)]" />
              <span>총 재생 시간 {formatTotalDuration(allDur)}</span>
            </>
          )}
        </>
      ) : (
        <span>{formatNumber(m.playlists?.length ?? 0)}개 플레이리스트</span>
      )}
      <span className="flex-1" />
      {m.mode === "demo" && <span className="chip !bg-[var(--accent-soft)] !text-accent">데모 모드</span>}
      <span className="hidden items-center gap-1.5 sm:flex" title={`오늘 사용한 API 할당량: ${formatNumber(used)} / ${formatNumber(quota)} 단위`}>
        할당량
        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--stroke-2)]">
          <span className="block h-full rounded-full" style={{ width: `${remainPct * 100}%`, background: remainPct < 0.1 ? "var(--danger)" : "var(--accent)" }} />
        </span>
        {formatNumber(Math.max(0, quota - used))}
      </span>
      <span className="flex items-center">
        <button
          className={`flex h-6 w-7 items-center justify-center rounded-[4px] hover:bg-[var(--hover)] ${m.settings.viewMode === "details" ? "bg-[var(--hover)] text-fg" : ""}`}
          title="자세히"
          aria-label="자세히 보기"
          onClick={() => m.setSettings({ viewMode: "details" })}
        >
          <TextBulletListLtr16Regular />
        </button>
        <button
          className={`flex h-6 w-7 items-center justify-center rounded-[4px] hover:bg-[var(--hover)] ${m.settings.viewMode === "large" ? "bg-[var(--hover)] text-fg" : ""}`}
          title="큰 아이콘"
          aria-label="큰 아이콘 보기"
          onClick={() => m.setSettings({ viewMode: "large" })}
        >
          <Grid16Regular />
        </button>
      </span>
    </div>
  );
}
