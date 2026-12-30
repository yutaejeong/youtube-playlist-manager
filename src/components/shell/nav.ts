import type { useStore } from "jotai";
import { uid } from "@/lib/format";
import type { Loc } from "@/lib/types";
import {
  MAIN_EXPLORER,
  defaultWindows,
  explorerTabsAtom,
  focusedWinAtom,
  newTab,
  windowsAtom,
  type TabState,
  type WinId,
  type WinState,
} from "@/store/atoms";

export type Store = ReturnType<typeof useStore>;

export const topZ = (w: Record<WinId, WinState>) => Math.max(0, ...Object.values(w).map((x) => x.z));

/** 창을 보이게 하고 맨 앞으로 */
export function showWindow(store: Store, id: WinId) {
  store.set(windowsAtom, (w) => {
    const base = w[id] ?? defaultWindows[id];
    if (!base) return w;
    return { ...w, [id]: { ...base, open: true, min: false, z: topZ(w) + 1 } };
  });
  store.set(focusedWinAtom, id);
}

export function explorerIds(store: Store, { visibleOnly = false } = {}) {
  const w = store.get(windowsAtom);
  return Object.keys(w)
    .filter((id) => w[id].kind === "explorer" && w[id].open && (!visibleOnly || !w[id].min))
    .sort((a, b) => w[b].z - w[a].z);
}

/** 가장 최근에 쓴 탐색기 창을 앞으로 (없으면 기본 창을 연다) */
export function showExplorer(store: Store): WinId {
  const focused = store.get(focusedWinAtom);
  const w = store.get(windowsAtom);
  const id =
    focused && w[focused]?.kind === "explorer" && w[focused].open ? focused : (explorerIds(store)[0] ?? MAIN_EXPLORER);
  if (!store.get(explorerTabsAtom)[id]) {
    const t = newTab();
    store.set(explorerTabsAtom, (all) => ({ ...all, [id]: { tabs: [t], activeId: t.id } }));
  }
  showWindow(store, id);
  return id;
}

/** 탐색기 창을 열고 현재 탭에서 위치 이동 */
export function navigateExplorer(store: Store, loc: Loc, opts: { search?: string } = {}) {
  const id = showExplorer(store);
  store.set(explorerTabsAtom, (all) => {
    const wt = all[id];
    return {
      ...all,
      [id]: {
        ...wt,
        tabs: wt.tabs.map((t) => {
          if (t.id !== wt.activeId) return t;
          const history = [...t.history.slice(0, t.index + 1), loc].slice(-50);
          return {
            ...t,
            history,
            index: history.length - 1,
            sel: [],
            anchor: null,
            focus: null,
            renaming: null,
            search: opts.search ?? "",
          };
        }),
      },
    };
  });
}

/** 새 탐색기 창을 만든다. rect를 주지 않으면 계단식으로 배치 */
export function openExplorerWindow(
  store: Store,
  tabs: TabState[] = [newTab()],
  rect?: { x: number; y: number; w: number; h: number },
): WinId {
  const id = `explorer-${uid()}`;
  const wins = store.get(windowsAtom);
  const n = explorerIds(store).length;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const w = Math.min(1080, vw - 80);
  const h = Math.min(680, vh - 140);
  const r = rect ?? { x: 60 + (n % 6) * 32, y: 30 + (n % 6) * 32, w, h };
  store.set(explorerTabsAtom, (all) => ({ ...all, [id]: { tabs, activeId: tabs[0].id } }));
  store.set(windowsAtom, {
    ...wins,
    [id]: { kind: "explorer", open: true, min: false, max: false, snap: null, ...r, z: topZ(wins) + 1 },
  });
  store.set(focusedWinAtom, id);
  return id;
}

/** 탐색기 창을 완전히 없앤다 (기본 창은 닫힌 상태로만 남긴다) */
export function destroyExplorerWindow(store: Store, id: WinId) {
  if (id === MAIN_EXPLORER) {
    store.set(windowsAtom, (w) => ({ ...w, [id]: { ...w[id], open: false, min: false, max: w[id].max } }));
  } else {
    store.set(windowsAtom, (w) => {
      const next = { ...w };
      delete next[id];
      return next;
    });
    store.set(explorerTabsAtom, (all) => {
      const next = { ...all };
      delete next[id];
      return next;
    });
  }
  if (store.get(focusedWinAtom) === id) store.set(focusedWinAtom, explorerIds(store, { visibleOnly: true })[0] ?? null);
}

/** 새로 고침 뒤 창·탭 상태를 서로 맞춘다 */
export function reconcileWindows(store: Store) {
  const tabs = store.get(explorerTabsAtom);
  const wins: Record<WinId, WinState> = {};
  for (const [id, w] of Object.entries(store.get(windowsAtom))) {
    const kind = w.kind ?? (id === "player" ? "player" : "explorer");
    if (kind === "settings") continue;
    if (kind === "explorer" && id !== MAIN_EXPLORER && !tabs[id]?.tabs.length) continue;
    wins[id] = { ...w, kind, snap: w.snap ?? null };
  }
  wins[MAIN_EXPLORER] ??= defaultWindows[MAIN_EXPLORER];
  // 플레이어 대기열은 저장하지 않으므로 창도 닫아 둔다
  wins.player = { ...(wins.player ?? defaultWindows.player), open: false };
  if (!Object.values(wins).some((w) => w.kind === "explorer" && w.open)) {
    wins[MAIN_EXPLORER] = { ...wins[MAIN_EXPLORER], open: true, min: false };
  }
  store.set(windowsAtom, wins);

  const fixed = { ...tabs };
  for (const id of Object.keys(fixed)) if (!wins[id]) delete fixed[id];
  if (!fixed[MAIN_EXPLORER]?.tabs.length) {
    const t = newTab();
    fixed[MAIN_EXPLORER] = { tabs: [t], activeId: t.id };
  }
  store.set(explorerTabsAtom, fixed);
}
