import type { ReactNode } from "react";
import { AppIcon, PlayerAppIcon, RecycleBinIcon } from "@/components/icons";

export { Icon } from "@/ios/icons";

/** 선으로 그린 도구 막대 아이콘 */
const LINES = {
  sidebar: <><rect x="2.5" y="4" width="15" height="12" rx="2.6" /><path d="M7.6 4v12M4.4 7h1.4M4.4 9.4h1.4" /></>,
  preview: <><rect x="2.5" y="4" width="15" height="12" rx="2.6" /><path d="M12.4 4v12M14.2 7h1.4M14.2 9.4h1.4" /></>,
  large: <><rect x="3" y="3" width="6" height="6" rx="1.4" /><rect x="11" y="3" width="6" height="6" rx="1.4" /><rect x="3" y="11" width="6" height="6" rx="1.4" /><rect x="11" y="11" width="6" height="6" rx="1.4" /></>,
  medium: <>{[3, 8.4, 13.8].flatMap((x) => [3, 8.4, 13.8].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="3.4" height="3.4" rx=".9" />))}</>,
  tiles: <><rect x="3" y="3.5" width="5" height="5" rx="1.2" /><rect x="3" y="11.5" width="5" height="5" rx="1.2" /><path d="M11 5h6M11 7.4h4M11 13h6M11 15.4h4" /></>,
  details: <path d="M3 5h.01M3 10h.01M3 15h.01M6.5 5H17M6.5 10H17M6.5 15H17" />,
  tools: <><path d="M4 16l8-8" /><path d="M13.5 2.8l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8zM6 3.6l.5 1.2 1.2.5-1.2.5L6 7l-.5-1.2-1.2-.5 1.2-.5zM15.5 11l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" fill="currentColor" stroke="none" /></>,
} satisfies Record<string, ReactNode>;
export type LineName = keyof typeof LINES;

export function Line({ n, size = 18 }: { n: LineName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {LINES[n]}
    </svg>
  );
}

export type AppName = "finder" | "player" | "settings" | "search" | "trash" | "trashFull";

/** Dock에 놓는 아이콘. 바탕과 그림 모두 이 앱에서 그렸다 */
export function AppTile({ n }: { n: AppName }) {
  if (n === "trash" || n === "trashFull")
    return (
      <span className="tile" data-n="trash">
        <RecycleBinIcon size={48} full={n === "trashFull"} />
      </span>
    );
  return (
    <span className="tile" data-n={n}>
      {n === "finder" && <AppIcon size={48} />}
      {n === "player" && <PlayerAppIcon size={48} />}
      {n === "search" && (
        <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" aria-hidden>
          <circle cx="21" cy="21" r="10.5" />
          <path d="M29 29l8.5 8.5" />
        </svg>
      )}
      {n === "settings" && (
        <svg viewBox="0 0 48 48" width="48" height="48" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" aria-hidden>
          <path d="M11 15h26M11 24h26M11 33h26" opacity=".55" />
          <g fill="#fff" stroke="none">
            <circle cx="30" cy="15" r="4.6" />
            <circle cx="18" cy="24" r="4.6" />
            <circle cx="27" cy="33" r="4.6" />
          </g>
        </svg>
      )}
    </span>
  );
}
