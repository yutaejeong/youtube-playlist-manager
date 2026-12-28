"use client";

import { useEffect, useState } from "react";

/** 창 크기와, 화면 키보드가 가린 높이(--kb) */
export function useViewport() {
  const [size, set] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    const on = () => {
      const w = root.clientWidth;
      const h = root.clientHeight;
      set((s) => (s.w === w && s.h === h ? s : { w, h }));
      const kb = vv && vv.scale === 1 ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
      const up = kb > 80;
      root.style.setProperty("--kb", `${up ? Math.round(kb) : 0}px`);
      root.toggleAttribute("data-kb", up);
      // iOS는 입력란을 보이게 하려고 문서 자체를 밀어 올린다
      if (window.scrollY && root.dataset.flow === undefined) window.scrollTo(0, 0);
    };
    on();
    window.addEventListener("resize", on);
    vv?.addEventListener("resize", on);
    vv?.addEventListener("scroll", on);
    return () => {
      window.removeEventListener("resize", on);
      vv?.removeEventListener("resize", on);
      vv?.removeEventListener("scroll", on);
    };
  }, []);
  return size;
}
