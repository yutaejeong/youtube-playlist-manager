"use client";

import { useStore } from "jotai";
import type { ReactNode } from "react";
import type { WinId } from "@/store/atoms";
import { ResizeHandles, WinContext, useWin, useWindowFrame } from "@/components/shell/windowFrame";
import { minimize } from "./state";

const GAP = 8;

/** 신호등 단추. 가운데는 최소화, 초록은 화면 채우기 */
export function Lights({ only }: { only?: "close" }) {
  const win = useWin();
  const store = useStore();
  return (
    <div className="lights" data-no-drag>
      <button data-c="close" aria-label="닫기" onClick={win.close}>
        <svg viewBox="0 0 12 12" aria-hidden><path d="M3.6 3.6l4.8 4.8M8.4 3.6L3.6 8.4" /></svg>
      </button>
      <button data-c="min" aria-label="최소화" disabled={!!only} onClick={() => minimize(store, win.id)}>
        <svg viewBox="0 0 12 12" aria-hidden><path d="M2.8 6h6.4" /></svg>
      </button>
      <button data-c="zoom" aria-label={win.maximized || win.snapped ? "원래 크기로" : "화면 채우기"} disabled={!!only} onClick={win.toggleMax}>
        <svg viewBox="0 0 12 12" aria-hidden><path d="M3.4 7V3.4H7zM8.6 5v3.6H5z" fill="currentColor" stroke="none" /></svg>
      </button>
    </div>
  );
}

export function MacWindow({ id, label, minW = 560, minH = 340, fixed, onClose, children }: { id: WinId; label: string; minW?: number; minH?: number; fixed?: boolean; onClose?: () => void; children: ReactNode }) {
  const frame = useWindowFrame(id, { minW, minH, onClose });
  if (!frame) return null;
  const { ctx, style, moving, floating, focus, focused, startResize } = frame;
  // 화면에 맞춘 윈도우는 가장자리와 사이를 조금 띄운다
  const inset = floating ? style : { ...style, translate: `${GAP / 2}px ${GAP / 2}px`, width: `calc(${style.width} - ${GAP}px)`, height: `calc(${style.height} - ${GAP}px)` };
  return (
    <WinContext.Provider value={ctx}>
      <section
        role="dialog"
        aria-label={label}
        className="mac-window"
        data-win={id}
        data-front={focused || undefined}
        data-min={ctx.state.min || undefined}
        data-moving={moving || undefined}
        onPointerDownCapture={focus}
        style={inset}
      >
        {children}
        {!fixed && !ctx.maximized && <ResizeHandles start={startResize} />}
      </section>
    </WinContext.Provider>
  );
}
