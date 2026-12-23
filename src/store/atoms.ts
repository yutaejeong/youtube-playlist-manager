import { atom } from "jotai";
import { atomWithStorage, createJSONStorage } from "jotai/utils";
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
const sessionJSON = createJSONStorage<TabState[]>(() => sessionStorage);
export const tabsAtom = atomWithStorage<TabState[]>("ytpm-tabs", [firstTab], sessionJSON, {
  getOnInit: true,
});
export const activeTabIdAtom = atom<string | null>(null);

/* ───────────── 클립보드 ───────────── */

export type ClipboardData =
  | { mode: "cut" | "copy"; kind: "videos"; items: PlaylistItem[]; sourceId: string }
  | { mode: "cut" | "copy"; kind: "playlists"; playlists: Playlist[] };
export const clipboardAtom = atom<ClipboardData | null>(null);

/* ───────────── 창 ───────────── */

export interface WinState {
  open: boolean;
  min: boolean;
  max: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}
export type WinId = "explorer" | "player";
export const windowsAtom = atom<Record<WinId, WinState>>({
  explorer: { open: true, min: false, max: true, x: 80, y: 40, w: 1180, h: 720, z: 2 },
  player: { open: false, min: false, max: false, x: 160, y: 80, w: 720, h: 480, z: 1 },
});
export const focusedWinAtom = atom<WinId | null>("explorer");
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
}
export const menuAtom = atom<MenuState | null>(null);

export interface DialogState {
  id: string;
  render: (close: (v?: unknown) => void) => ReactNode;
  resolve: (v: unknown) => void;
}
export const dialogsAtom = atom<DialogState[]>([]);

export const dragHintAtom = atom<{ x: number; y: number; text: string } | null>(null);
