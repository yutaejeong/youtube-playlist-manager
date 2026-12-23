"use client";

import { Dismiss16Regular, Square16Regular, SquareMultiple16Regular, Subtract16Regular } from "@fluentui/react-icons";
import { useAtom } from "jotai";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { focusedWinAtom, windowsAtom, type WinId, type WinState } from "@/store/atoms";

export const TASKBAR_H = 48;

interface WinCtx {
  id: WinId;
  state: WinState;
  maximized: boolean;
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
  const [wins, setWins] = useAtom(windowsAtom);
  const [focused, setFocused] = useAtom(focusedWinAtom);
  const s = wins[id];
  const small = useIsSmall();
  const maximized = s.max || small;
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const resize = useRef<{ edge: string; sx: number; sy: number; s: WinState } | null>(null);
  const [moving, setMoving] = useState(false);

  const patch = useCallback(
    (p: Partial<WinState>) => setWins((w) => ({ ...w, [id]: { ...w[id], ...p } })),
    [id, setWins],
  );

  const focus = useCallback(() => {
    if (focused === id) return;
    setFocused(id);
    setWins((w) => {
      const top = Math.max(...Object.values(w).map((x) => x.z));
      return { ...w, [id]: { ...w[id], z: top + 1 } };
    });
  }, [focused, id, setFocused, setWins]);

  const startDrag = (e: React.PointerEvent) => {
    if (e.button !== 0 || small) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, input, [data-no-drag]")) return;
    let st = s;
    if (s.max) {
      // 최대화 상태에서 끌면 원래 크기로 복원하면서 포인터 아래에 둔다
      const w = Math.min(s.w, window.innerWidth - 40);
      st = { ...s, max: false, x: e.clientX - w / 2, y: 0, w };
      patch({ max: false, x: st.x, y: 0, w });
    }
    drag.current = { dx: e.clientX - st.x, dy: e.clientY - st.y };
    setMoving(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (drag.current) {
        const x = Math.max(-s.w + 120, Math.min(window.innerWidth - 120, e.clientX - drag.current.dx));
        const y = Math.max(0, Math.min(window.innerHeight - TASKBAR_H - 40, e.clientY - drag.current.dy));
        patch({ x, y });
      } else if (resize.current) {
        const r = resize.current;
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
      }
    };
    const up = (e: PointerEvent) => {
      if (drag.current && e.clientY <= 2) patch({ max: true }); // 위쪽 가장자리에 놓으면 최대화 (스냅)
      drag.current = null;
      resize.current = null;
      setMoving(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [patch, s.w, minW, minH]);

  const startResize = (edge: string) => (e: React.PointerEvent) => {
    e.stopPropagation();
    resize.current = { edge, sx: e.clientX, sy: e.clientY, s };
    setMoving(true);
  };

  const ctx: WinCtx = {
    id,
    state: s,
    maximized,
    startDrag,
    toggleMax: () => !small && patch({ max: !s.max }),
    minimize: () => patch({ min: true }),
    close: () => {
      patch({ open: false, min: false });
      onClose?.();
    },
  };

  if (!s.open) return null;

  const style: React.CSSProperties = maximized
    ? { left: 0, top: 0, width: "100%", height: "100%", zIndex: s.z }
    : { left: s.x, top: s.y, width: s.w, height: s.h, zIndex: s.z };

  return (
    <Ctx.Provider value={ctx}>
      <section
        role="dialog"
        aria-label={label}
        data-win={id}
        onPointerDownCapture={focus}
        className={`anim-win absolute flex flex-col overflow-hidden ${maximized ? "" : "rounded-[8px]"} ${
          moving ? "select-none" : "transition-[opacity,transform] duration-200"
        }`}
        style={{
          ...style,
          boxShadow: maximized ? "none" : "var(--shadow-win)",
          opacity: s.min ? 0 : 1,
          transform: s.min ? "translateY(60%) scale(0.6)" : undefined,
          pointerEvents: s.min ? "none" : undefined,
          background: "var(--chrome)",
          backdropFilter: "blur(60px) saturate(160%)",
          WebkitBackdropFilter: "blur(60px) saturate(160%)",
          outline: !maximized && focused === id ? "1px solid rgba(0,0,0,.05)" : undefined,
        }}
      >
        {children}
        {!maximized && (
          <>
            <div className="absolute right-0 top-2 bottom-2 w-1.5 cursor-ew-resize" onPointerDown={startResize("e")} />
            <div className="absolute left-0 top-2 bottom-2 w-1.5 cursor-ew-resize" onPointerDown={startResize("w")} />
            <div className="absolute bottom-0 left-2 right-2 h-1.5 cursor-ns-resize" onPointerDown={startResize("s")} />
            <div className="absolute top-0 left-2 right-2 h-1 cursor-ns-resize" onPointerDown={startResize("n")} />
            <div className="absolute bottom-0 right-0 h-3 w-3 cursor-nwse-resize" onPointerDown={startResize("se")} />
            <div className="absolute bottom-0 left-0 h-3 w-3 cursor-nesw-resize" onPointerDown={startResize("sw")} />
          </>
        )}
      </section>
    </Ctx.Provider>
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
      <button
        className="flex w-[46px] items-center justify-center hover:bg-[var(--hover)]"
        onClick={w.toggleMax}
        aria-label={w.maximized ? "이전 크기로 복원" : "최대화"}
        title={w.maximized ? "이전 크기로 복원" : "최대화"}
      >
        {w.maximized ? <SquareMultiple16Regular /> : <Square16Regular />}
      </button>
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
