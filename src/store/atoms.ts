import { atom } from "jotai";
import { atomWithStorage, createJSONStorage, selectAtom } from "jotai/utils";
import type { ReactNode } from "react";
import { uid } from "@/lib/format";
import type { BinEntry, Loc, Playlist, PlaylistItem, SortState, UserInfo, ViewMode } from "@/lib/types";

/* ───────────── 세션 ───────────── */

export type Mode = "google" | "demo";
export interface Session {
  mode: Mode;
  user: UserInfo;
}
export const sessionAtom = atom<Session | null>(null);
export const lastModeAtom = atomWithStorage<Mode | null>("ytpm-mode", null, undefined, { getOnInit: true });
export const authExpiredAtom = atom(false);

/* ───────────── 설정 ───────────── */

export interface Settings {
  theme: "system" | "light" | "dark";
  viewMode: ViewMode;
  showNav: boolean;
  showDetails: boolean;
  showPreview: boolean;
  checkboxes: boolean;
  confirmDelete: boolean;
  videoSort: SortState;
  playlistSort: SortState;
  columnWidths: Record<string, number>;
  dailyQuota: number;
}

export const defaultSettings: Settings = {
  theme: "system",
  viewMode: "details",
  showNav: true,
  showDetails: true,
  showPreview: false,
  checkboxes: false,
  confirmDelete: false,
  videoSort: { key: "position", dir: "asc" },
  playlistSort: { key: "title", dir: "asc" },
  columnWidths: {},
  dailyQuota: 10_000,
};

const settingsBaseAtom = atomWithStorage<Partial<Settings>>("ytpm-settings", {}, undefined, {
  getOnInit: true,
});
export const settingsAtom = atom(
  (get) => ({ ...defaultSettings, ...get(settingsBaseAtom) }) as Settings,
  (get, set, patch: Partial<Settings>) => {
    set(settingsBaseAtom, { ...get(settingsBaseAtom), ...patch });
  },
);

/* ───────────── 즐겨찾기 / 최근 / 휴지통 ───────────── */

export const pinsAtom = atomWithStorage<Record<string, string[]>>("ytpm-pins", {}, undefined, {
  getOnInit: true,
});
export interface RecentEntry {
  playlistId: string;
  videoId?: string;
  title: string;
  thumbnail?: string;
  at: number;
}
export const recentAtom = atomWithStorage<Record<string, RecentEntry[]>>("ytpm-recent", {}, undefined, {
  getOnInit: true,
});
export const binAtom = atomWithStorage<Record<string, BinEntry[]>>("ytpm-bin", {}, undefined, {
  getOnInit: true,
});

/* ───────────── 탭 / 탐색 ───────────── */

export interface TabState {
  id: string;
  history: Loc[];
  index: number;
  search: string;
  sel: string[];
  anchor: string | null;
  focus: string | null;
  renaming: string | null;
}

export function newTab(loc: Loc = { kind: "home" }): TabState {
  return {
    id: uid(),
    history: [loc],
    index: 0,
    search: "",
    sel: [],
    anchor: null,
    focus: null,
    renaming: null,
  };
}

const firstTab = newTab();
const sessionJSON = <T,>() => createJSONStorage<T>(() => sessionStorage);

/** 탐색기 창마다 따로 가지는 탭 목록 */
export interface WinTabs {
  tabs: TabState[];
  activeId: string;
}
export const MAIN_EXPLORER = "explorer";
export const explorerTabsAtom = atomWithStorage<Record<string, WinTabs>>(
  "ytpm-wintabs",
  { [MAIN_EXPLORER]: { tabs: [firstTab], activeId: firstTab.id } },
  sessionJSON(),
  { getOnInit: true },
);

/* ───────────── 클립보드 ───────────── */

export type ClipboardData =
  | { mode: "cut" | "copy"; kind: "videos"; items: PlaylistItem[]; sourceId: string }
  | { mode: "cut" | "copy"; kind: "playlists"; playlists: Playlist[] };
export const clipboardAtom = atom<ClipboardData | null>(null);

/* ───────────── 창 ───────────── */

/** 바탕 화면 영역 기준 비율 좌표 (0~1). 스냅된 창의 위치 */
export interface SnapRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface WinState {
  /** settings는 macOS의 설정 윈도우 */
  kind: "explorer" | "player" | "settings";
  open: boolean;
  min: boolean;
  max: boolean;
  /** 화면 절반·4분할 등에 스냅된 위치. x/y/w/h는 스냅 전 크기로 남아 있어 끌어내면 복원된다 */
  snap: SnapRect | null;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}
export type WinId = string;
export const defaultWindows: Record<WinId, WinState> = {
  [MAIN_EXPLORER]: { kind: "explorer", open: true, min: false, max: true, snap: null, x: 80, y: 40, w: 1180, h: 720, z: 2 },
  player: { kind: "player", open: false, min: false, max: false, snap: null, x: 160, y: 80, w: 720, h: 480, z: 1 },
};
export const windowsAtom = atomWithStorage<Record<WinId, WinState>>("ytpm-windows", defaultWindows, sessionJSON(), {
  getOnInit: true,
});
/** 열린 탐색기 창 id 목록만 구독 (창을 끌 때마다 바탕 화면 전체가 다시 그려지지 않게) */
export const explorerWinIdsAtom = selectAtom(
  windowsAtom,
  (w) =>
    Object.keys(w)
      .filter((id) => w[id].kind === "explorer" && w[id].open)
      .join("|"),
);

export const focusedWinAtom = atom<WinId | null>(MAIN_EXPLORER);
/** 제목 표시줄을 끌고 있는 창 */
export const draggingWinAtom = atom<WinId | null>(null);
/** 끌고 있는 탭 */
export const draggingTabAtom = atom<string | null>(null);
/** 스냅 미리보기 (끌기 중 가장자리에 닿았을 때) */
export const snapPreviewAtom = atom<SnapRect | null>(null);
/** 위쪽 가운데로 끌었을 때 나타나는 스냅 레이아웃 막대 */
export const snapBarAtom = atom<{ hover: string | null } | null>(null);
/** 스냅 지원: 남은 영역을 채울 창 고르기 */
export const snapAssistAtom = atom<{ zones: SnapRect[]; placed: WinId[] } | null>(null);
export const startMenuOpenAtom = atom(false);

/* ───────────── 플레이어 ───────────── */

export interface PlayerState {
  queue: { videoId: string; title: string; channelTitle?: string; thumbnail?: string }[];
  index: number;
  sourceTitle?: string;
}
export const playerAtom = atom<PlayerState | null>(null);

/* ───────────── 작업 진행 / 알림 / 실행 취소 ───────────── */

export interface Progress {
  id: string;
  title: string;
  detail: string;
  from?: string;
  to?: string;
  done: number;
  total: number;
  startedAt: number;
  cancelled: boolean;
}
export const progressAtom = atom<Progress | null>(null);

export interface Toast {
  id: string;
  title: string;
  message?: string;
  kind?: "info" | "success" | "error";
  action?: { label: string; run: () => void };
  /** 보이는 시간 */
  ms?: number;
}
export const toastsAtom = atom<Toast[]>([]);

export interface UndoEntry {
  label: string;
  run: () => Promise<void>;
}
export const undoStackAtom = atom<UndoEntry[]>([]);

/* ───────────── 컨텍스트 메뉴 / 대화 상자 ───────────── */

export interface MenuItem {
  key?: string;
  label?: string;
  icon?: ReactNode;
  shortcut?: string;
  disabled?: boolean;
  checked?: boolean;
  danger?: boolean;
  divider?: boolean;
  submenu?: MenuItem[];
  onClick?: () => void;
}
export interface MenuState {
  x: number;
  y: number;
  items: MenuItem[];
  quick?: MenuItem[];
  minWidth?: number;
  /** 단추에서 내려온 메뉴 (컨텍스트 메뉴가 아님) */
  pullDown?: boolean;
}
export const menuAtom = atom<MenuState | null>(null);

export interface DialogState {
  id: string;
  render: (close: (v?: unknown) => void) => ReactNode;
  resolve: (v: unknown) => void;
}
export const dialogsAtom = atom<DialogState[]>([]);

export const dragHintAtom = atom<{ x: number; y: number; text: string } | null>(null);
