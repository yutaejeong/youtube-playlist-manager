"use client";

/** 탐색기 창의 키보드 동작 가운데 Windows와 macOS가 똑같이 쓰는 것 */
import { useStore } from "jotai";
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { dialogsAtom, focusedWinAtom, progressAtom } from "@/store/atoms";
import type { Commands } from "./commands";
import { entryTitle, type ExplorerModel } from "./model";

export function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
}

/** 화살표·Home·End·Page 키로 옮겨 간다. keepSelection이면 초점만 옮긴다. 처리했으면 true */
export function moveFocus(e: KeyboardEvent, m: ExplorerModel, root: HTMLElement, keepSelection: boolean) {
  const k = e.key;
  const nav = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"];
  if (!nav.includes(k) || !m.entries.length) return false;
  e.preventDefault();
  const keys = m.entries.map((x) => x.key);
  const curKey = m.tab.focus ?? m.tab.sel[m.tab.sel.length - 1];
  let cur = curKey ? keys.indexOf(curKey) : -1;
  let next = cur;
  const grid = m.settings.viewMode !== "details" && m.loc.kind !== "home";
  if (cur < 0) next = 0;
  else if (k === "Home") next = 0;
  else if (k === "End") next = keys.length - 1;
  else if (k === "PageUp") next = Math.max(0, cur - 10);
  else if (k === "PageDown") next = Math.min(keys.length - 1, cur + 10);
  else if (!grid && (k === "ArrowUp" || k === "ArrowLeft")) next = Math.max(0, cur - 1);
  else if (!grid && (k === "ArrowDown" || k === "ArrowRight")) next = Math.min(keys.length - 1, cur + 1);
  else if (k === "ArrowLeft") next = Math.max(0, cur - 1);
  else if (k === "ArrowRight") next = Math.min(keys.length - 1, cur + 1);
  else {
    const el = (key: string) =>
      root.querySelector(`[data-content-view] [data-key="${CSS.escape(key)}"]`) as HTMLElement | null;
    const r0 = el(keys[cur])?.getBoundingClientRect();
    if (r0) {
      let best = -1;
      let bestScore = Infinity;
      keys.forEach((kk, i) => {
        const r = el(kk)?.getBoundingClientRect();
        if (!r) return;
        const dy = k === "ArrowDown" ? r.top - r0.top : r0.top - r.top;
        if (dy < 5) return;
        const score = dy * 1000 + Math.abs(r.left - r0.left);
        if (score < bestScore) {
          bestScore = score;
          best = i;
        }
      });
      if (best >= 0) next = best;
    }
  }
  cur = Math.max(0, cur);
  const nk = keys[next];
  if (e.shiftKey) {
    const a = m.tab.anchor ? keys.indexOf(m.tab.anchor) : cur;
    const [lo, hi] = a < next ? [a, next] : [next, a];
    m.setSelection(keys.slice(lo, hi + 1), m.tab.anchor ?? keys[cur], nk);
  } else if (keepSelection) {
    m.setTab({ focus: nk });
  } else {
    m.setSelection([nk], nk, nk);
  }
  return true;
}

/** 이름의 첫 글자들을 쳐서 바로 가기 */
export function useTypeAhead() {
  const ref = useRef({ buf: "", t: 0 });
  return useCallback((k: string, m: ExplorerModel) => {
    if (k.length !== 1 || !m.entries.length) return;
    const now = Date.now();
    const ta = ref.current;
    ta.buf = now - ta.t > 900 ? k.toLowerCase() : ta.buf + k.toLowerCase();
    ta.t = now;
    const keys = m.entries;
    const cur = Math.max(0, keys.findIndex((x) => x.key === m.tab.focus));
    const order = [...keys.slice(ta.buf.length > 1 ? cur : cur + 1), ...keys.slice(0, cur + 1)];
    const hit = order.find((x) => entryTitle(x).toLowerCase().startsWith(ta.buf));
    if (hit) m.setSelection([hit.key], hit.key, hit.key);
  }, []);
}

/** 키보드로 상황에 맞는 메뉴를 연다 */
export function openMenuAtFocus(root: HTMLElement, m: ExplorerModel, cmd: Commands) {
  const key = m.tab.focus ?? m.tab.sel[0];
  const el = key ? (root.querySelector(`[data-content-view] [data-key="${CSS.escape(key)}"]`) as HTMLElement | null) : null;
  const r = el?.getBoundingClientRect() ?? root.querySelector("[data-content-view]")!.getBoundingClientRect();
  cmd.showContextMenu({ clientX: r.left + 40, clientY: r.top + (el ? r.height / 2 : 40) }, m.selected.find((x) => x.key === key) ?? null);
}

type Latest = MutableRefObject<{ m: ExplorerModel; cmd: Commands }>;

/** 붙여넣기는 paste 이벤트로 받는다 (클립보드 권한을 묻지 않고 글자를 얻으려고) */
export function usePasteLinks(latest: Latest) {
  const store = useStore();
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (store.get(focusedWinAtom) !== latest.current.m.winId) return;
      if (store.get(dialogsAtom).length || store.get(progressAtom)) return;
      if (isTyping(e.target)) return;
      e.preventDefault();
      latest.current.cmd.paste(undefined, e.clipboardData?.getData("text") ?? "");
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [store, latest]);
}

/** 끌어서 너비를 바꾸는 칸 */
export function useSplit(initial: number, min: number, max: number, fromRight = false) {
  const [width, setWidth] = useState(initial);
  const start = (e: React.PointerEvent) => {
    e.preventDefault();
    const sx = e.clientX;
    const move = (ev: PointerEvent) => {
      const d = ev.clientX - sx;
      setWidth(Math.max(min, Math.min(max, width + (fromRight ? -d : d))));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return { width, start };
}
