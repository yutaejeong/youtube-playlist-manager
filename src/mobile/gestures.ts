"use client";

import { useEffect, useRef, type PointerEvent as RPointerEvent, type RefObject } from "react";

/** 길게 눌러 연 메뉴 위에서 손을 떼도 항목이 눌리지 않게, 다음에 새로 누를 때까지 click을 막는다 */
function swallowClick() {
  const stop = (e: MouseEvent) => {
    if (!e.isTrusted) return;
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener("click", stop, true);
  window.addEventListener("pointerdown", () => window.removeEventListener("click", stop, true), { capture: true, once: true });
}

/** 길게 누르기. 뗄 때 따라오는 click은 삼킨다 */
export function useLongPress(onLong: (el: HTMLElement) => void, onTap?: () => void) {
  const s = useRef<{ t?: ReturnType<typeof setTimeout>; x: number; y: number; fired: boolean }>({ x: 0, y: 0, fired: false });
  const clear = () => clearTimeout(s.current.t);
  useEffect(() => () => clearTimeout(s.current.t), []);
  return {
    onPointerDown: (e: RPointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      const el = e.currentTarget;
      clear();
      s.current = { x: e.clientX, y: e.clientY, fired: false };
      if ((e.target as HTMLElement).closest("[data-nolong]")) return;
      s.current.t = setTimeout(() => {
        s.current.fired = true;
        swallowClick();
        onLong(el);
      }, 420);
    },
    onPointerMove: (e: RPointerEvent) => {
      if (Math.hypot(e.clientX - s.current.x, e.clientY - s.current.y) > 10) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => {
      e.preventDefault();
      if (s.current.fired) return;
      clear();
      s.current.fired = true;
      onLong(e.currentTarget);
    },
    onClick: () => {
      if (s.current.fired) {
        s.current.fired = false;
        return;
      }
      onTap?.();
    },
  };
}

interface DragInfo {
  dx: number;
  dy: number;
  /** px/ms */
  vx: number;
  vy: number;
}

/**
 * 한 축으로 잠기는 터치 끌기. 스크롤과 겹치지 않도록 방향이 정해진 뒤에만 기본 동작을 막는다.
 * begin이 false면 이번 손짓은 무시한다.
 */
export function useDrag(
  ref: RefObject<HTMLElement>,
  opts: {
    axis: "x" | "y";
    enabled?: boolean;
    begin: (e: TouchEvent, d: { dx: number; dy: number }) => boolean;
    move: (d: DragInfo) => void;
    end: (d: DragInfo) => void;
    /** 손을 대는 순간 브라우저의 기본 손짓(iOS 사파리의 가장자리 뒤로 가기)을 막을지 */
    claim?: (e: TouchEvent) => boolean;
  },
) {
  const o = useRef(opts);
  o.current = opts;
  const enabled = opts.enabled !== false;
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let sx = 0;
    let sy = 0;
    let lx = 0;
    let ly = 0;
    let lt = 0;
    let vx = 0;
    let vy = 0;
    let mode: "idle" | "wait" | "drag" = "idle";
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        mode = "idle";
        return;
      }
      sx = lx = e.touches[0].clientX;
      sy = ly = e.touches[0].clientY;
      lt = e.timeStamp;
      vx = vy = 0;
      mode = "wait";
      if (o.current.claim?.(e) && e.cancelable) e.preventDefault();
    };
    const move = (e: TouchEvent) => {
      if (mode === "idle") return;
      const { clientX: x, clientY: y } = e.touches[0];
      const dx = x - sx;
      const dy = y - sy;
      if (mode === "wait") {
        if (Math.hypot(dx, dy) < 8) return;
        const along = o.current.axis === "x" ? Math.abs(dx) > Math.abs(dy) : Math.abs(dy) > Math.abs(dx);
        if (!along || !e.cancelable || !o.current.begin(e, { dx, dy })) {
          mode = "idle";
          return;
        }
        mode = "drag";
      }
      e.preventDefault();
      e.stopPropagation();
      const dt = Math.max(1, e.timeStamp - lt);
      vx = 0.6 * ((x - lx) / dt) + 0.4 * vx;
      vy = 0.6 * ((y - ly) / dt) + 0.4 * vy;
      lx = x;
      ly = y;
      lt = e.timeStamp;
      o.current.move({ dx, dy, vx, vy });
    };
    const end = () => {
      if (mode === "drag") o.current.end({ dx: lx - sx, dy: ly - sy, vx, vy });
      mode = "idle";
    };
    el.addEventListener("touchstart", start, { passive: false });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, [ref, enabled]);
}

/** 아래로 끌어 닫는 시트. 안쪽 목록은 맨 위까지 올라와 있을 때만 시트를 끈다 */
export function useSheetDrag(ref: RefObject<HTMLElement>, onClose: () => void) {
  useDrag(ref, {
    axis: "y",
    begin: (e, d) => {
      if (d.dy < 0) return false;
      for (let n = e.target as HTMLElement | null; n && n !== ref.current; n = n.parentElement) {
        if (n.scrollTop > 0 || n.tagName === "TEXTAREA" || n.dataset.nodrag !== undefined) return false;
      }
      ref.current!.style.transition = "none";
      return true;
    },
    move: ({ dy }) => {
      ref.current!.style.transform = `translateY(${Math.max(0, dy)}px)`;
    },
    end: ({ dy, vy }) => {
      const el = ref.current!;
      el.style.transition = "";
      if (dy > el.offsetHeight * 0.35 || (vy > 0.5 && dy > 24)) {
        el.style.setProperty("--from", `${dy}px`);
        el.style.transform = "";
        onClose();
      } else el.style.transform = "";
    },
  });
}
