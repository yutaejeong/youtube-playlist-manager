"use client";

import { Dismiss16Regular, Square16Regular, SquareMultiple16Regular, Subtract16Regular } from "@fluentui/react-icons";
import { useAtom, useAtomValue, useStore } from "jotai";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { draggingWinAtom, focusedWinAtom, windowsAtom, type WinId, type WinState } from "@/store/atoms";
import { applySnap, desktopRect, dragWindow, zonePx } from "./drag";
import { topZ } from "./nav";
import { SnapLayouts } from "./SnapOverlays";

export const TASKBAR_H = 48;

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
const Ctx = createContext<WinCtx | null>(null);
export const useWin = () => useContext(Ctx)!;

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

export function Window({
  id,
  children,
  minW = 520,
  minH = 340,
  onClose,
  label,
}: {
  id: WinId;
  children: ReactNode;
  minW?: number;
  minH?: number;
  onClose?: () => void;
  label: string;
}) {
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

  return (
    <Ctx.Provider value={ctx}>
      <section
        role="dialog"
        aria-label={label}
        data-win={id}
        onPointerDownCapture={focus}
        className={`anim-win absolute flex flex-col overflow-hidden ${floating ? "rounded-[8px]" : ""} ${
          moving ? "select-none" : "transition-[left,top,width,height,opacity,transform] duration-200 ease-[cubic-bezier(.1,.9,.2,1)]"
        }`}
        style={{
          ...style,
          boxShadow: maximized ? "none" : snapped ? "0 0 0 1px var(--stroke-soft)" : "var(--shadow-win)",
          opacity: s.min ? 0 : 1,
          transform: s.min ? "translateY(60%) scale(0.6)" : undefined,
          pointerEvents: s.min ? "none" : undefined,
          background: "var(--chrome)",
          backdropFilter: "blur(60px) saturate(160%)",
          WebkitBackdropFilter: "blur(60px) saturate(160%)",
          outline: floating && focused === id ? "1px solid rgba(0,0,0,.05)" : undefined,
        }}
      >
        {children}
        {!maximized && (
          <>
            <div className="absolute right-0 top-2 bottom-2 w-1.5 cursor-ew-resize touch-none" onPointerDown={startResize("e")} />
            <div className="absolute left-0 top-2 bottom-2 w-1.5 cursor-ew-resize touch-none" onPointerDown={startResize("w")} />
            <div className="absolute bottom-0 left-2 right-2 h-1.5 cursor-ns-resize touch-none" onPointerDown={startResize("s")} />
            <div className="absolute top-0 left-2 right-2 h-1 cursor-ns-resize touch-none" onPointerDown={startResize("n")} />
            <div className="absolute bottom-0 right-0 h-3 w-3 cursor-nwse-resize touch-none" onPointerDown={startResize("se")} />
            <div className="absolute bottom-0 left-0 h-3 w-3 cursor-nesw-resize touch-none" onPointerDown={startResize("sw")} />
          </>
        )}
      </section>
    </Ctx.Provider>
  );
}

/** 최대화 단추에 잠시 마우스를 올리면 나오는 스냅 레이아웃 */
function MaxButton() {
  const w = useWin();
  const store = useStore();
  const small = useIsSmall();
  const btn = useRef<HTMLButtonElement>(null);
  const [flyout, setFlyout] = useState<{ right: number; top: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const enter = () => {
    if (small) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const r = btn.current?.getBoundingClientRect();
      if (r) setFlyout({ right: Math.max(8, window.innerWidth - r.right - 60), top: r.bottom + 4 });
    }, flyout ? 0 : 480);
  };
  const leave = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFlyout(null), 260);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const restore = w.maximized || w.snapped;
  return (
    <>
      <button
        ref={btn}
        className="flex w-[46px] items-center justify-center hover:bg-[var(--hover)]"
        onClick={() => {
          setFlyout(null);
          w.toggleMax();
        }}
        onPointerEnter={(e) => e.pointerType === "mouse" && enter()}
        onPointerLeave={leave}
        aria-label={restore ? "이전 크기로 복원" : "최대화"}
        title={flyout ? undefined : restore ? "이전 크기로 복원" : "최대화"}
      >
        {restore ? <SquareMultiple16Regular /> : <Square16Regular />}
      </button>
      {flyout &&
        createPortal(
          <div
            className="menu !p-2"
            style={{ right: flyout.right, top: flyout.top, zIndex: 1200 }}
            onPointerEnter={enter}
            onPointerLeave={leave}
            role="menu"
            aria-label="스냅 레이아웃"
          >
            <SnapLayouts
              onPick={(zone, layout) => {
                setFlyout(null);
                applySnap(store, w.id, zone, layout);
              }}
            />
          </div>,
          document.body,
        )}
    </>
  );
}

export function WindowControls() {
  const w = useWin();
  return (
    <div className="flex h-full shrink-0 items-stretch" data-no-drag>
      <button
        className="flex w-[46px] items-center justify-center hover:bg-[var(--hover)]"
        onClick={w.minimize}
        aria-label="최소화"
        title="최소화"
      >
        <Subtract16Regular />
      </button>
      <MaxButton />
      <button
        className="flex w-[46px] items-center justify-center hover:bg-[#c42b1c] hover:text-white"
        onClick={w.close}
        aria-label="닫기"
        title="닫기"
      >
        <Dismiss16Regular />
      </button>
    </div>
  );
}
