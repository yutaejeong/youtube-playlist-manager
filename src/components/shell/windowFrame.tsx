"use client";

/** 창의 상태와 동작. 겉모습은 Windows(shell/Window)와 macOS(mac/MacWindow)가 따로 그린다 */
import { useAtom, useAtomValue, useStore } from "jotai";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { draggingWinAtom, focusedWinAtom, windowsAtom, type WinId, type WinState } from "@/store/atoms";
import { applySnap, desktopRect, dragWindow, zonePx } from "./drag";
import { topZ } from "./nav";

interface WinCtx {
  id: WinId;
  state: WinState;
  maximized: boolean;
  snapped: boolean;
  startDrag: (e: React.PointerEvent) => void;
  toggleMax: () => void;
  minimize: () => void;
  close: () => void;
}
export const WinContext = createContext<WinCtx | null>(null);
export const useWin = () => useContext(WinContext)!;

export function useIsSmall() {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 820px)");
    const on = () => setSmall(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return small;
}

const pct = (v: number) => `${+(v * 100).toFixed(4)}%`;

export function useWindowFrame(id: WinId, { minW = 520, minH = 340, onClose }: { minW?: number; minH?: number; onClose?: () => void } = {}) {
  const store = useStore();
  const [wins, setWins] = useAtom(windowsAtom);
  const [focused, setFocused] = useAtom(focusedWinAtom);
  const dragging = useAtomValue(draggingWinAtom) === id;
  const s = wins[id];
  const small = useIsSmall();
  const maximized = !!s && (s.max || small);
  const snapped = !!s?.snap && !maximized;
  const resize = useRef<{ edge: string; sx: number; sy: number; s: WinState } | null>(null);
  const [resizing, setResizing] = useState(false);
  const moving = dragging || resizing;

  const patch = useCallback(
    (p: Partial<WinState>) => setWins((w) => (w[id] ? { ...w, [id]: { ...w[id], ...p } } : w)),
    [id, setWins],
  );

  const focus = useCallback(() => {
    if (focused === id) return;
    setFocused(id);
    setWins((w) => (w[id] ? { ...w, [id]: { ...w[id], z: topZ(w) + 1 } } : w));
  }, [focused, id, setFocused, setWins]);

  useEffect(() => {
    if (!resizing) return;
    const move = (e: PointerEvent) => {
      const r = resize.current;
      if (!r) return;
      const dx = e.clientX - r.sx;
      const dy = e.clientY - r.sy;
      const next: Partial<WinState> = {};
      if (r.edge.includes("e")) next.w = Math.max(minW, r.s.w + dx);
      if (r.edge.includes("s")) next.h = Math.max(minH, r.s.h + dy);
      if (r.edge.includes("w")) {
        const w = Math.max(minW, r.s.w - dx);
        next.w = w;
        next.x = r.s.x + (r.s.w - w);
      }
      if (r.edge.includes("n")) {
        const h = Math.max(minH, r.s.h - dy);
        next.h = h;
        next.y = Math.max(0, r.s.y + (r.s.h - h));
      }
      patch(next);
    };
    const up = () => {
      resize.current = null;
      setResizing(false);
      document.body.classList.remove("win-dragging");
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [resizing, patch, minW, minH]);

  if (!s || !s.open) return null;

  const startResize = (edge: string) => (e: React.PointerEvent) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    let base = s;
    if (s.snap) {
      // 스냅된 창 크기를 조절하면 그 자리에서 일반 창이 된다
      const px = zonePx(s.snap, desktopRect());
      base = { ...s, snap: null, x: px.x, y: px.y, w: px.w, h: px.h };
      patch({ snap: null, x: px.x, y: px.y, w: px.w, h: px.h });
    }
    resize.current = { edge, sx: e.clientX, sy: e.clientY, s: base };
    document.body.classList.add("win-dragging");
    setResizing(true);
  };

  const ctx: WinCtx = {
    id,
    state: s,
    maximized,
    snapped,
    startDrag: (e) => !small && dragWindow(store, id, e),
    toggleMax: () => {
      if (small) return;
      if (s.max || s.snap) patch({ max: false, snap: null });
      else applySnap(store, id, { x: 0, y: 0, w: 1, h: 1 });
    },
    minimize: () => patch({ min: true }),
    close: () => {
      patch({ open: false, min: false });
      onClose?.();
    },
  };

  const style: React.CSSProperties = maximized
    ? { left: 0, top: 0, width: "100%", height: "100%", zIndex: s.z }
    : s.snap
      ? { left: pct(s.snap.x), top: pct(s.snap.y), width: pct(s.snap.w), height: pct(s.snap.h), zIndex: s.z }
      : { left: s.x, top: s.y, width: s.w, height: s.h, zIndex: s.z };
  const floating = !maximized && !snapped;

  return { ctx, style, floating, moving, focus, focused: focused === id, startResize };
}

/** 가장자리를 끌어 크기를 바꾸는 손잡이 */
export function ResizeHandles({ start: startResize }: { start: (edge: string) => (e: React.PointerEvent) => void }) {
  return (
    <>
        <div className="absolute right-0 top-2 bottom-2 w-1.5 cursor-ew-resize touch-none" onPointerDown={startResize("e")} />
        <div className="absolute left-0 top-2 bottom-2 w-1.5 cursor-ew-resize touch-none" onPointerDown={startResize("w")} />
        <div className="absolute bottom-0 left-2 right-2 h-1.5 cursor-ns-resize touch-none" onPointerDown={startResize("s")} />
        <div className="absolute top-0 left-2 right-2 h-1 cursor-ns-resize touch-none" onPointerDown={startResize("n")} />
        <div className="absolute bottom-0 right-0 h-3 w-3 cursor-nwse-resize touch-none" onPointerDown={startResize("se")} />
        <div className="absolute bottom-0 left-0 h-3 w-3 cursor-nesw-resize touch-none" onPointerDown={startResize("sw")} />
    </>
  );
}
