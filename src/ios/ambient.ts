"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { setThemeColor } from "@/lib/platform";

/**
 * 화면 맨 위의 은은한 색(--amb). 시계가 있는 상태 표시줄은 iOS가 body 배경색으로 직접 칠하므로,
 * 화면 위쪽 색과 body 배경색을 늘 같게 두어 한 화면처럼 이어지게 한다.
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

/** 지금 맨 앞에 보이는 화면의 색으로 상태 표시줄을 맞춘다. dim은 시트 뒤를 어둡게 하는 정도(%) */
export function syncBand(dim: number) {
  const boot = document.getElementById("boot");
  const pages = document.querySelectorAll(".tab[data-active] .page:not([data-state=exit]) > .screen");
  const el = document.querySelector(".player[data-open]") ?? pages[pages.length - 1] ?? document.documentElement;
  const amb = getComputedStyle(el).getPropertyValue("--amb").trim();
  const color = boot && boot.dataset.done === undefined ? "#000" : dim ? `color-mix(in srgb, ${amb}, #000 ${dim}%)` : amb;
  document.documentElement.style.backgroundColor = document.body.style.backgroundColor = color;
  setThemeColor(color);
}

/**
 * iOS 27은 페이지를 상태 표시줄 아래부터 그리면서도 위쪽 안전 영역을 또 알려줘 여백이 두 번 생긴다(webkit.org/b/313800).
 * 이미 비켜난 만큼을 뺀다. ?pwa=2로 시작한 앱만 상태 표시줄 방식(default)이 확실하므로 그때만 고친다.
 */
export function fixInsets(probe: HTMLElement) {
  const root = document.documentElement;
  if (root.dataset.pwa !== "2") return;
  const { innerWidth: w, innerHeight: h, screen } = window;
  const long = Math.max(screen.width, screen.height);
  const short = Math.min(screen.width, screen.height);
  const full = h > w ? long : short;
  const wide = h > w ? short : long;
  const gap = Math.abs(w - wide) < 2 ? full - h : 0;
  const env = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  if (gap > 8 && gap < 120) root.style.setProperty("--sat", `${Math.max(0, env - gap)}px`);
  else root.style.removeProperty("--sat");
}
