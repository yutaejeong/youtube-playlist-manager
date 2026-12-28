"use client";

import { useEffect, useRef } from "react";

/**
 * Android 시스템 뒤로 가기(제스처·버튼). 닫을 수 있는 것(화면·시트·선택 모드·플레이어)마다 history 항목을 하나씩 두어
 * 뒤로 가기가 앱을 끄지 않고 맨 위의 것부터 닫게 한다.
 */
interface BackLayer {
  prio: number;
  seq: number;
  onBack: () => void;
}
export const BACK = { tab: 0, page: 1, select: 2, player: 3, layer: 4 } as const;

const layers: BackLayer[] = [];
let seq = 0;
let depth = 0;
let waiting = false;
let timer: ReturnType<typeof setTimeout> | undefined;

const stateDepth = (s: unknown) => (s as { ytd?: number } | null)?.ytd ?? 0;

function sync() {
  if (waiting) return;
  const want = layers.length;
  if (want < depth) {
    waiting = true;
    window.history.go(want - depth);
    return;
  }
  while (depth < want) window.history.pushState({ ytd: ++depth }, "");
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(sync, 0);
}

export function installBackHandler() {
  depth = stateDepth(window.history.state);
  const onPop = (e: PopStateEvent) => {
    const to = stateDepth(e.state);
    const steps = depth - to;
    depth = to;
    if (waiting) waiting = false;
    else if (steps > 0) {
      const top = [...layers].sort((a, b) => b.prio - a.prio || b.seq - a.seq).slice(0, steps);
      top.forEach((l) => l.onBack());
    }
    // 닫힌 것이 해제된 다음에 개수를 다시 맞춘다
    clearTimeout(timer);
    timer = setTimeout(sync, 50);
  };
  window.addEventListener("popstate", onPop);
  schedule();
  return () => window.removeEventListener("popstate", onPop);
}

export function useBack(active: boolean, prio: number, onBack: () => void) {
  const cb = useRef(onBack);
  cb.current = onBack;
  useEffect(() => {
    if (!active) return;
    const l: BackLayer = { prio, seq: ++seq, onBack: () => cb.current() };
    layers.push(l);
    schedule();
    return () => {
      layers.splice(layers.indexOf(l), 1);
      schedule();
    };
  }, [active, prio]);
}
