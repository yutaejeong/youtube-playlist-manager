"use client";

import { useEffect, useLayoutEffect } from "react";

/**
 * Safari 탭에서 쓰는 문서 스크롤(<html data-flow>).
 * Safari는 문서의 내용만 상태 표시줄과 도구 막대 뒤까지 그리고, fixed 요소와 그 안의 스크롤 영역은 막대 앞에서 자른다.
 * 그래서 맨 앞 화면 하나를 문서 흐름에 두고 창을 스크롤한다. 뒤에 깔린 화면은 평소처럼 자기 안에서 스크롤된 채 --y에 놓인다.
 */
const root = () => document.documentElement;
export const inFlow = () => root().dataset.flow !== undefined;

const pos = new WeakMap<Element, number>();
let cur: HTMLElement | null = null;
let locked = false;

const live = () => document.querySelector<HTMLElement>(".tab[data-active] .page[data-state=active] .scroll");

/** 화면의 스크롤 상태. 뒤에 깔린 화면이면 null */
export function scrollState(el: HTMLElement) {
  if (!inFlow()) return { y: el.scrollTop, max: el.scrollHeight - el.clientHeight };
  if (el !== cur || locked) return null;
  return { y: Math.max(0, window.scrollY), max: root().scrollHeight - window.innerHeight };
}

/** 화면을 손가락으로 밀기 시작할 때: 뒤 화면과, 앞 화면의 fixed 바를 지금 보이는 자리에 맞춘다 */
export function beginMove(under: HTMLElement) {
  if (!inFlow()) return;
  root().style.setProperty("--y", `${window.scrollY}px`);
  root().dataset.moving = "";
  const s = under.querySelector<HTMLElement>(".scroll");
  if (s) s.scrollTop = pos.get(s) ?? 0;
}
export const endMove = () => void delete root().dataset.moving;

/** view가 바뀔 때마다 앞에 온 화면의 스크롤 위치를 창에 옮긴다. lock이면 뒤의 문서가 움직이지 않는다 */
export function useFlow(on: boolean, lock: boolean, view: unknown) {
  useLayoutEffect(() => {
    if (!on) return;
    const el = root();
    el.dataset.flow = "";
    history.scrollRestoration = "manual";
    let top = true;
    const scroll = () => {
      if (locked) return;
      if (cur) {
        pos.set(cur, window.scrollY);
        cur.dispatchEvent(new Event("scroll"));
      }
      if (top !== window.scrollY <= 8) {
        top = !top;
        window.dispatchEvent(new Event("ambient"));
      }
    };
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      delete el.dataset.flow;
      if (cur) cur.scrollTop = pos.get(cur) ?? 0;
      cur = null;
      window.scrollTo(0, 0);
    };
  }, [on]);

  useLayoutEffect(() => {
    if (!on) return;
    const next = live();
    if (next === cur) return;
    const old = cur;
    cur = next;
    const y = (next && pos.get(next)) ?? 0;
    root().style.setProperty("--y", `${y}px`);
    window.scrollTo(0, y);
    if (old?.isConnected) old.scrollTop = pos.get(old) ?? 0;
  }, [on, view]);

  useEffect(() => {
    if (!on || !lock) return;
    locked = true;
    // 안에서 스크롤할 것이 없으면 손짓이 뒤의 문서로 넘어가므로 막는다
    const move = (e: TouchEvent) => {
      for (let n = e.target as HTMLElement | null; n && n !== document.body; n = n.parentElement) {
        if (n.tagName === "INPUT" || n.tagName === "TEXTAREA") return;
        if ((n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY)) || n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return;
      }
      if (e.cancelable) e.preventDefault();
    };
    document.addEventListener("touchmove", move, { passive: false });
    return () => {
      document.removeEventListener("touchmove", move);
      locked = false;
      // 시트 안의 입력란 때문에 iOS가 문서를 밀었을 수 있다
      window.scrollTo(0, (cur && pos.get(cur)) ?? 0);
    };
  }, [on, lock]);
}
