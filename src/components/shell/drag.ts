/**
 * 창 끌기 · 스냅 · 탭 끌기(분리/합치기) 컨트롤러.
 * 포인터 이벤트를 window에 걸어 두므로, 끄는 도중 DOM이 바뀌어도(탭이 새 창으로 옮겨 가도) 끊기지 않는다.
 */
import {
  draggingTabAtom,
  draggingWinAtom,
  explorerTabsAtom,
  focusedWinAtom,
  newTab,
  snapAssistAtom,
  snapBarAtom,
  snapPreviewAtom,
  windowsAtom,
  MAIN_EXPLORER,
  type SnapRect,
  type WinId,
  type WinState,
} from "@/store/atoms";
import { destroyExplorerWindow, openExplorerWindow, showWindow, topZ, type Store } from "./nav";

/* ───────────── 스냅 영역 ───────────── */

export const FULL: SnapRect = { x: 0, y: 0, w: 1, h: 1 };
export const isFull = (r: SnapRect | null | undefined) => !!r && r.x === 0 && r.y === 0 && r.w === 1 && r.h === 1;
export const sameRect = (a: SnapRect | null | undefined, b: SnapRect | null | undefined) =>
  a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h);

const T = 1 / 3;
/** Windows 11 스냅 레이아웃 (최대화 단추에 마우스를 올리거나 위쪽 가운데로 끌 때) */
export const LAYOUTS: SnapRect[][] = [
  [
    { x: 0, y: 0, w: 0.5, h: 1 },
    { x: 0.5, y: 0, w: 0.5, h: 1 },
  ],
  [
    { x: 0, y: 0, w: 2 * T, h: 1 },
    { x: 2 * T, y: 0, w: T, h: 1 },
  ],
  [
    { x: 0, y: 0, w: T, h: 1 },
    { x: T, y: 0, w: T, h: 1 },
    { x: 2 * T, y: 0, w: T, h: 1 },
  ],
  [
    { x: 0, y: 0, w: 0.5, h: 1 },
    { x: 0.5, y: 0, w: 0.5, h: 0.5 },
    { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
  ],
  [
    { x: 0, y: 0, w: 0.5, h: 0.5 },
    { x: 0.5, y: 0, w: 0.5, h: 0.5 },
    { x: 0, y: 0.5, w: 0.5, h: 0.5 },
    { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
  ],
];

const HALF_L = LAYOUTS[0][0];
const HALF_R = LAYOUTS[0][1];
const QUARTERS = LAYOUTS[4];

export function desktopRect(): DOMRect {
  const el = typeof document !== "undefined" ? document.querySelector("[data-desktop]") : null;
  return el ? el.getBoundingClientRect() : new DOMRect(0, 0, window.innerWidth, window.innerHeight - 48);
}

/** 스냅을 쓰기엔 화면이 좁은지 (휴대폰에서는 창이 항상 최대화) */
export const snapDisabled = (r = desktopRect()) => r.width < 820;

const EDGE = 8;

/** 포인터가 바탕 화면 가장자리·모서리에 닿았을 때의 스냅 영역 */
export function edgeZone(px: number, py: number, r: DOMRect): SnapRect | null {
  const x = px - r.left;
  const y = py - r.top;
  const cy = Math.min(140, r.height / 5);
  const cx = Math.min(140, r.width / 6);
  const L = x <= EDGE;
  const R = x >= r.width - EDGE;
  if (L || R) {
    if (y < cy) return L ? QUARTERS[0] : QUARTERS[1];
    if (y > r.height - cy) return L ? QUARTERS[2] : QUARTERS[3];
    return L ? HALF_L : HALF_R;
  }
  if (y <= EDGE) {
    if (x < cx) return QUARTERS[0];
    if (x > r.width - cx) return QUARTERS[1];
    return FULL;
  }
  return null;
}

/** 스냅된 뒤 남은 공간 (스냅 지원에서 다른 창으로 채울 곳) */
export function remainingZones(zone: SnapRect, layout?: SnapRect[]): SnapRect[] {
  if (layout) return layout.filter((z) => !sameRect(z, zone));
  if (sameRect(zone, HALF_L)) return [HALF_R];
  if (sameRect(zone, HALF_R)) return [HALF_L];
  const q = QUARTERS.findIndex((z) => sameRect(z, zone));
  if (q >= 0) return QUARTERS.filter((_, i) => i !== q);
  return [];
}

/** 스냅 영역의 실제 픽셀 위치 (바탕 화면 기준) */
export function zonePx(z: SnapRect, r = desktopRect()) {
  return { x: z.x * r.width, y: z.y * r.height, w: z.w * r.width, h: z.h * r.height };
}

/* ───────────── 창 상태 ───────────── */

function patch(store: Store, id: WinId, p: Partial<WinState>) {
  store.set(windowsAtom, (w) => (w[id] ? { ...w, [id]: { ...w[id], ...p } } : w));
}

/** 창을 스냅 영역(또는 최대화)으로 보내고, 남은 공간이 있으면 스냅 지원을 띄운다 */
export function applySnap(store: Store, id: WinId, zone: SnapRect, layout?: SnapRect[]) {
  store.set(windowsAtom, (w) =>
    w[id]
      ? {
          ...w,
          [id]: { ...w[id], open: true, min: false, max: isFull(zone), snap: isFull(zone) ? null : zone, z: topZ(w) + 1 },
        }
      : w,
  );
  store.set(focusedWinAtom, id);
  const zones = isFull(zone) ? [] : remainingZones(zone, layout);
  const wins = store.get(windowsAtom);
  const others = Object.entries(wins).some(([k, v]) => k !== id && v.open && !v.min);
  store.set(snapAssistAtom, zones.length && others ? { zones, placed: [id] } : null);
}

/* ───────────── 창 끌기 ───────────── */

interface MoveState {
  id: WinId;
  dx: number;
  dy: number;
  /** 끌기 시작 위치. 스냅하면 '이전 크기로 복원' 때 이 자리로 돌아온다 */
  origin: { x: number; y: number };
  zone: SnapRect | null;
  layout?: SnapRect[];
}

function setDraggingClass(on: boolean) {
  // 끄는 동안 iframe(미리 보기·플레이어)이 포인터 이벤트를 삼키지 않도록
  document.body.classList.toggle("win-dragging", on);
}

/** 끌기 시작: 최대화·스냅 상태면 원래 크기로 되돌리고 포인터 아래에 둔다 */
function beginMove(store: Store, id: WinId, px: number, py: number, grab?: { dx: number; dy: number }): MoveState {
  const r = desktopRect();
  const s = store.get(windowsAtom)[id];
  let { x, y, w, h } = s;
  if (s.max || s.snap) {
    const cur = document.querySelector(`[data-win="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    w = Math.min(s.w, r.width - 40);
    h = Math.min(s.h, r.height - 20);
    const ratio = cur ? (px - cur.left) / cur.width : 0.5;
    x = px - r.left - ratio * w;
    y = cur ? cur.top - r.top : 0;
    patch(store, id, { max: false, snap: null, x, y, w, h });
  }
  store.set(draggingWinAtom, id);
  store.set(snapAssistAtom, null);
  setDraggingClass(true);
  const origin = {
    x: Math.max(0, Math.min(r.width - Math.min(w, r.width), x)),
    y: Math.max(0, Math.min(r.height - Math.min(h, r.height), y)),
  };
  return { id, dx: grab?.dx ?? px - r.left - x, dy: grab?.dy ?? py - r.top - y, zone: null, origin };
}

function moveTo(store: Store, d: MoveState, px: number, py: number) {
  const r = desktopRect();
  const s = store.get(windowsAtom)[d.id];
  if (!s) return;
  const x = Math.max(-s.w + 120, Math.min(r.width - 120, px - r.left - d.dx));
  const y = Math.max(0, Math.min(r.height - 40, py - r.top - d.dy));
  if (x !== s.x || y !== s.y) patch(store, d.id, { x, y });

  if (snapDisabled(r)) return;
  // 위쪽 가운데: 스냅 레이아웃 막대
  const rx = px - r.left;
  const ry = py - r.top;
  const bar = store.get(snapBarAtom);
  const barEl = document.querySelector("[data-snap-bar]")?.getBoundingClientRect();
  const nearTop = ry < 24 && Math.abs(rx - r.width / 2) < 220;
  const inBar = !!barEl && px > barEl.left - 24 && px < barEl.right + 24 && py < barEl.bottom + 24;
  let hover: { key: string; zone: SnapRect; layout: SnapRect[] } | null = null;
  if (bar && inBar) {
    const el = document
      .elementsFromPoint(px, py)
      .find((e) => (e as HTMLElement).dataset?.snapZone) as HTMLElement | undefined;
    if (el) {
      const [li, zi] = el.dataset.snapZone!.split(":").map(Number);
      hover = { key: el.dataset.snapZone!, zone: LAYOUTS[li][zi], layout: LAYOUTS[li] };
    }
  }
  if (nearTop || (bar && inBar)) {
    if (!bar || bar.hover !== (hover?.key ?? null)) store.set(snapBarAtom, { hover: hover?.key ?? null });
  } else if (bar) store.set(snapBarAtom, null);

  const zone = hover?.zone ?? (bar && inBar ? null : edgeZone(px, py, r));
  d.layout = hover?.layout;
  if (!sameRect(zone, d.zone)) {
    d.zone = zone;
    store.set(snapPreviewAtom, zone);
  }
}

function endMove(store: Store, d: MoveState) {
  store.set(snapPreviewAtom, null);
  store.set(snapBarAtom, null);
  store.set(draggingWinAtom, null);
  setDraggingClass(false);
  if (d.zone) {
    patch(store, d.id, d.origin);
    applySnap(store, d.id, d.zone, d.layout);
  }
}

function cancelMove(store: Store) {
  store.set(snapPreviewAtom, null);
  store.set(snapBarAtom, null);
  store.set(draggingWinAtom, null);
  setDraggingClass(false);
}

/** 제목 표시줄을 눌렀을 때: 조금 움직여야 끌기가 시작된다 (더블클릭 최대화와 겹치지 않게) */
export function dragWindow(store: Store, id: WinId, e: React.PointerEvent) {
  if (e.button !== 0) return;
  if ((e.target as HTMLElement).closest("button, input, a, [data-no-drag]")) return;
  if (snapDisabled()) return;
  const sx = e.clientX;
  const sy = e.clientY;
  let d: MoveState | null = null;
  const move = (ev: PointerEvent) => {
    if (!d) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      d = beginMove(store, id, sx, sy);
    }
    moveTo(store, d, ev.clientX, ev.clientY);
  };
  const up = (ev: PointerEvent) => {
    cleanup();
    if (!d) return;
    if (ev.type === "pointercancel") cancelMove(store);
    else endMove(store, d);
  };
  const cleanup = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}

/* ───────────── 탭 끌기 ───────────── */

function tabsOf(store: Store, win: WinId) {
  return store.get(explorerTabsAtom)[win]?.tabs ?? [];
}

function moveTab(store: Store, win: WinId, tabId: string, index: number) {
  store.set(explorerTabsAtom, (all) => {
    const wt = all[win];
    const from = wt.tabs.findIndex((t) => t.id === tabId);
    if (from < 0 || from === index) return all;
    const tabs = wt.tabs.filter((t) => t.id !== tabId);
    tabs.splice(index, 0, wt.tabs[from]);
    return { ...all, [win]: { ...wt, tabs } };
  });
}

/** 탭을 창에서 떼어 낸다 (활성 탭이었다면 옆 탭을 활성화) */
export function takeTab(store: Store, win: WinId, tabId: string) {
  const all = store.get(explorerTabsAtom);
  const wt = all[win];
  const idx = wt.tabs.findIndex((t) => t.id === tabId);
  const tab = wt.tabs[idx];
  const tabs = wt.tabs.filter((t) => t.id !== tabId);
  const activeId = wt.activeId === tabId ? (tabs[Math.max(0, idx - 1)]?.id ?? "") : wt.activeId;
  store.set(explorerTabsAtom, { ...all, [win]: { tabs, activeId } });
  return tab;
}

/** 탭 하나를 새 창으로 분리 */
export function detachTab(store: Store, win: WinId, tabId: string, rect?: { x: number; y: number; w: number; h: number }) {
  const tab = takeTab(store, win, tabId);
  return openExplorerWindow(store, [tab], rect);
}

/** 다른 창의 탭 줄에 끼워 넣기. 원래 창은 사라진다 */
function attachWindow(store: Store, from: WinId, to: WinId, px: number) {
  const [tab] = tabsOf(store, from);
  if (!tab) return;
  const strip = document.querySelector(`[data-tabstrip="${CSS.escape(to)}"]`);
  const idx = strip
    ? Array.from(strip.querySelectorAll<HTMLElement>("[data-tab-id]")).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.left + r.width / 2 < px;
      }).length
    : tabsOf(store, to).length;
  cancelMove(store);
  if (from === MAIN_EXPLORER) {
    // 기본 창은 지우지 않고 닫아 둔다 (작업 표시줄에서 다시 열 수 있게)
    const t = newTab();
    store.set(explorerTabsAtom, (all) => ({ ...all, [from]: { tabs: [t], activeId: t.id } }));
  }
  destroyExplorerWindow(store, from);
  store.set(explorerTabsAtom, (all) => {
    const wt = all[to];
    const tabs = [...wt.tabs];
    tabs.splice(idx, 0, tab);
    return { ...all, [to]: { tabs, activeId: tab.id } };
  });
  showWindow(store, to);
}

/** 포인터 아래에 (다른 창에 가려지지 않은) 다른 창의 탭 줄이 있으면 그 창 id */
function stripUnder(px: number, py: number, exclude: WinId): WinId | null {
  const self = document.querySelector(`[data-win="${CSS.escape(exclude)}"]`);
  for (const el of document.elementsFromPoint(px, py)) {
    if (self?.contains(el)) continue;
    if (el.closest("[data-desktop-overlay]")) continue;
    const strip = (el as HTMLElement).closest<HTMLElement>("[data-tabstrip]");
    return strip ? strip.dataset.tabstrip! : null;
  }
  return null;
}

type Phase = { k: "pending" } | { k: "strip"; win: WinId } | { k: "window"; d: MoveState };

/** 탭을 눌렀을 때: 옆으로 끌면 순서 바꾸기, 아래로 끌어내면 새 창, 다른 창 탭 줄에 놓으면 합치기 */
export function startTabDrag(store: Store, win: WinId, tabId: string, e: React.PointerEvent) {
  if (e.button !== 0) return;
  const sx = e.clientX;
  const sy = e.clientY;
  const tr = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const grabX = sx - tr.left;
  const grabY = sy - tr.top;
  const canWindow = !snapDisabled();
  let phase: Phase = { k: "pending" };

  // 탭의 왼쪽 위가 창 왼쪽 위에서 얼마나 떨어져 있는지 (pl-2, pt-2)
  const TAB_DX = 8;
  const TAB_DY = 8;

  const move = (ev: PointerEvent) => {
    const px = ev.clientX;
    const py = ev.clientY;
    if (phase.k === "pending") {
      if (Math.hypot(px - sx, py - sy) < 5) return;
      store.set(draggingTabAtom, tabId);
      if (tabsOf(store, win).length === 1 && canWindow) {
        // 탭이 하나뿐이면 창째로 끈다 (다른 창 탭 줄에 놓으면 합쳐짐)
        phase = { k: "window", d: beginMove(store, win, sx, sy) };
      } else phase = { k: "strip", win };
    }

    if (phase.k === "strip") {
      const strip = document.querySelector(`[data-tabstrip="${CSS.escape(phase.win)}"]`);
      const sr = strip?.getBoundingClientRect();
      const out = !sr || py < sr.top - 28 || py > sr.bottom + 28 || px < sr.left - 48 || px > sr.right + 48;
      if (!out) {
        const others = Array.from(strip!.querySelectorAll<HTMLElement>("[data-tab-id]")).filter((el) => el.dataset.tabId !== tabId);
        const idx = others.filter((el) => {
          const r = el.getBoundingClientRect();
          return r.left + r.width / 2 < px;
        }).length;
        moveTab(store, phase.win, tabId, idx);
        return;
      }
      if (!canWindow) return;
      if (tabsOf(store, phase.win).length > 1) {
        const r = desktopRect();
        const src = store.get(windowsAtom)[phase.win];
        const w = Math.min(src.w, r.width - 40);
        const h = Math.min(src.h, r.height - 20);
        const dx = grabX + TAB_DX;
        const dy = grabY + TAB_DY;
        const id = detachTab(store, phase.win, tabId, { x: px - r.left - dx, y: Math.max(0, py - r.top - dy), w, h });
        phase = { k: "window", d: beginMove(store, id, px, py, { dx, dy }) };
      } else {
        phase = { k: "window", d: beginMove(store, phase.win, px, py) };
      }
    }

    if (phase.k === "window") {
      const target = stripUnder(px, py, phase.d.id);
      if (target && store.get(windowsAtom)[target]?.kind === "explorer") {
        attachWindow(store, phase.d.id, target, px);
        phase = { k: "strip", win: target };
        return;
      }
      moveTo(store, phase.d, px, py);
    }
  };

  const up = (ev: PointerEvent) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    store.set(draggingTabAtom, null);
    if (phase.k === "window") {
      if (ev.type === "pointercancel") cancelMove(store);
      else endMove(store, phase.d);
    }
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}
