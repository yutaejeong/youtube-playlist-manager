import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import type { Commands } from "@/components/explorer/commands";
import { applySnap, desktopRect } from "@/components/shell/drag";
import { destroyExplorerWindow, explorerIds, showWindow, topZ, type Store } from "@/components/shell/nav";
import { MAIN_EXPLORER, defaultWindows, explorerTabsAtom, focusedWinAtom, newTab, windowsAtom, type MenuItem, type SnapRect, type WinId } from "@/store/atoms";

/* ───────────── 보기 설정 ───────────── */

export interface MacView {
  /** 탭이 하나여도 탭 막대를 보인다 */
  tabBar: boolean;
  pathBar: boolean;
  statusBar: boolean;
}
export const macViewAtom = atomWithStorage<MacView>("ytpm-mac-view", { tabBar: false, pathBar: true, statusBar: true }, undefined, { getOnInit: true });
export const spotlightAtom = atom(false);
export const quickLookAtom = atom(false);

/* ───────────── 메뉴 막대가 읽는 앞쪽 윈도우 ───────────── */

export interface MenuGroup {
  title: string;
  items: MenuItem[];
}
export interface FinderHandle {
  cmd: Commands;
  menus: () => MenuGroup[];
}
/** 열린 탐색기 윈도우의 명령. 메뉴 막대와 Dock은 윈도우 밖에 있어 여기서 찾는다 */
export const finders = new Map<WinId, FinderHandle>();

export function frontFinder(store: Store): FinderHandle | undefined {
  const focused = store.get(focusedWinAtom);
  const id = focused && finders.has(focused) ? focused : explorerIds(store)[0];
  return id ? finders.get(id) : undefined;
}

/* ───────────── 윈도우 ───────────── */

/** 첫 윈도우는 화면을 채우지 않고 가운데에 띄운다 */
export function placeMainWindow(store: Store) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(1180, vw - 160);
  const h = Math.min(760, vh - 180);
  store.set(windowsAtom, (all) => ({
    ...all,
    [MAIN_EXPLORER]: { ...defaultWindows[MAIN_EXPLORER], ...all[MAIN_EXPLORER], max: false, snap: null, w, h, x: Math.round((vw - w) / 2), y: Math.max(16, Math.round((vh - 130 - h) / 2)) },
  }));
}

export const SETTINGS = "settings";

export function openSettings(store: Store) {
  const r = desktopRect();
  const w = 560;
  const h = 440;
  store.set(windowsAtom, (all) => ({
    ...all,
    [SETTINGS]: all[SETTINGS] ?? { kind: "settings", open: true, min: false, max: false, snap: null, x: Math.max(0, (r.width - w) / 2), y: Math.max(0, (r.height - h) / 3), w, h, z: topZ(all) + 1 },
  }));
  showWindow(store, SETTINGS);
}

export const minimize = (store: Store, id: WinId) => {
  store.set(windowsAtom, (w) => (w[id] ? { ...w, [id]: { ...w[id], min: true } } : w));
  const next = Object.entries(store.get(windowsAtom))
    .filter(([, w]) => w.open && !w.min)
    .sort(([, a], [, b]) => b.z - a.z)[0];
  store.set(focusedWinAtom, next?.[0] ?? null);
};

export const TILES: Record<"left" | "right" | "fill", SnapRect> = {
  left: { x: 0, y: 0, w: 0.5, h: 1 },
  right: { x: 0.5, y: 0, w: 0.5, h: 1 },
  fill: { x: 0, y: 0, w: 1, h: 1 },
};
export const tile = (store: Store, id: WinId, where: keyof typeof TILES) => applySnap(store, id, TILES[where]);

/** 모든 윈도우의 탭을 한 윈도우로 모은다 */
export function mergeWindows(store: Store, into: WinId) {
  const others = explorerIds(store).filter((id) => id !== into);
  const all = store.get(explorerTabsAtom);
  const moved = others.flatMap((id) => all[id]?.tabs ?? []);
  if (!moved.length) return;
  store.set(explorerTabsAtom, { ...all, [into]: { ...all[into], tabs: [...all[into].tabs, ...moved] } });
  for (const id of others) destroyExplorerWindow(store, id);
  // 기본 윈도우는 닫힌 채 남으므로, 옮긴 탭이 두 곳에 있지 않게 새 탭으로 바꾼다
  if (into !== MAIN_EXPLORER) {
    const t = newTab();
    store.set(explorerTabsAtom, (cur) => ({ ...cur, [MAIN_EXPLORER]: { tabs: [t], activeId: t.id } }));
  }
  showWindow(store, into);
}
