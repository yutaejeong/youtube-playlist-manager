"use client";

import { Dismiss16Regular, Square16Regular, SquareMultiple16Regular, Subtract16Regular } from "@fluentui/react-icons";
import { useStore } from "jotai";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { WinId } from "@/store/atoms";
import { applySnap } from "./drag";
import { SnapLayouts } from "./SnapOverlays";
import { ResizeHandles, WinContext, useIsSmall, useWin, useWindowFrame } from "./windowFrame";

export { useIsSmall, useWin };

export const TASKBAR_H = 48;

export function Window({
  id,
  children,
  minW,
  minH,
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
  const frame = useWindowFrame(id, { minW, minH, onClose });
  if (!frame) return null;
  const { ctx, style, floating, moving, focus, focused, startResize } = frame;
  const { state: s, maximized, snapped } = ctx;

  return (
    <WinContext.Provider value={ctx}>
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
          outline: floating && focused ? "1px solid rgba(0,0,0,.05)" : undefined,
        }}
      >
        {children}
        {!maximized && <ResizeHandles start={startResize} />}
      </section>
    </WinContext.Provider>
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
