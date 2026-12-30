"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { setThemeColor } from "@/lib/platform";
import { inFlow } from "./flow";

/**
 * 화면 맨 위의 은은한 색(--amb). 그림이 있는 화면은 그림에서 뽑는다.
 * 앱 밖(Safari의 위아래 막대, 뷰포트가 짧을 때 남는 아래쪽 띠)은 iOS가 배경색으로 칠하므로 맞닿은 화면 색과 같게 둔다.
 */
type Hue = { h: number; s: number };
const cache = new Map<string, Promise<Hue | null>>();

async function readHue(src: string): Promise<Hue | null> {
  try {
    // <img>가 받아 둔 응답에는 CORS 헤더가 없을 수 있어 주소를 달리한다
    const res = await fetch(src + (src.includes("?") ? "&" : "?") + "amb", { mode: "cors", credentials: "omit" });
    const bmp = await createImageBitmap(await res.blob());
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(bmp, 0, 0, 16, 16);
    const d = ctx.getImageData(0, 0, 16, 16).data;
    let x = 0;
    let y = 0;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      const max = Math.max(r, g, b);
      const chroma = max - Math.min(r, g, b);
      if (!chroma) continue;
      const h = (max === r ? (g - b) / chroma : max === g ? 2 + (b - r) / chroma : 4 + (r - g) / chroma) * (Math.PI / 3);
      x += Math.cos(h) * chroma;
      y += Math.sin(h) * chroma;
      sum += chroma;
    }
    const h = Math.round((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    // 색이 거의 없는 그림은 회색으로 둔다
    return { h, s: Math.round(Math.min(80, (sum / 256) * 1.6)) };
  } catch {
    return null;
  }
}

/** 그림에서 뽑은 색. 아직 모르거나 읽지 못하면 앱 기본색을 쓴다 */
export function useAmbient(src?: string): CSSProperties | undefined {
  const [hue, setHue] = useState<Hue | null>(null);
  useEffect(() => {
    setHue(null);
    if (!src) return;
    let on = true;
    if (!cache.has(src)) cache.set(src, readHue(src));
    void cache.get(src)!.then((v) => on && setHue(v));
    return () => {
      on = false;
    };
  }, [src]);
  useEffect(() => {
    window.dispatchEvent(new Event("ambient"));
  }, [hue]);
  return hue ? ({ "--h": hue.h, "--s": `${hue.s}%` } as CSSProperties) : undefined;
}

const css = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();

/** 지금 맨 앞에 보이는 화면의 위아래 색으로 앱 바깥을 맞춘다. dim은 시트 뒤를 어둡게 하는 정도(%) */
export function syncEdges(dim: number) {
  const root = document.documentElement;
  const boot = document.getElementById("boot");
  if (boot && boot.dataset.done === undefined) return; // 부팅 중에는 boot.ts의 배경색 그대로
  const pages = document.querySelectorAll(".tab[data-active] .page:not([data-state=exit]) > .screen");
  const el = document.querySelector(".player[data-open]") ?? pages[pages.length - 1] ?? root;
  const sheet = document.querySelector(".nui-sheet[data-size=large][data-state=open]");
  const mix = (c: string) => (dim ? `color-mix(in srgb, ${c}, #000 ${dim}%)` : c);
  const top = mix(css(el, "--amb"));
  const bottom = sheet ? css(sheet, "--bg") : mix(css(root, "--bg"));
  root.style.setProperty("--edge-top", top);
  root.style.setProperty("--edge-bottom", bottom);
  // 문서가 스크롤될 때는 맨 위에서만 상태 표시줄 자리에 배경색이 드러난다
  root.style.backgroundColor = document.body.style.backgroundColor = inFlow() && !sheet && window.scrollY <= 8 ? top : bottom;
  // Safari는 배경색이 바뀐 것을 놓치기도 해서, theme-color를 잠깐 흔들어 다시 읽게 한다
  setThemeColor(top + "fe");
  requestAnimationFrame(() => setThemeColor(top));
}
