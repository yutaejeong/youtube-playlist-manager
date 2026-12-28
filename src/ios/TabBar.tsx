"use client";

import { useAtom, useAtomValue } from "jotai";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { navAtom, useNav, type Tab } from "@/mobile/nav";
import { Icon } from "./icons";
import { SearchField } from "./SearchField";
import { barsMinAtom } from "./state";

export const TABS = [
  ["home", "홈"],
  ["library", "보관함"],
  ["settings", "설정"],
] as const;
const N = TABS.length;
const PAD = 4;
/** 들어 올린 렌즈가 바 밖으로 나오는 정도 */
const GROW_X = 8;
const GROW_Y = 9;

/** 렌즈 자리만 뚫린 모양. 바깥은 그림자가 잘리지 않게 넉넉히 둔다 */
function holed(w: number, h: number, cx: number, cy: number, lw: number, lh: number) {
  const r = Math.min(lw, lh) / 2;
  const x = cx - lw / 2;
  const y = cy - lh / 2;
  const a = `a${r} ${r} 0 0 1`;
  return `path(evenodd, "M-60 -60H${w + 60}V${h + 60}H-60ZM${x + r} ${y}h${lw - 2 * r}${a} ${r} ${r}v${lh - 2 * r}${a} ${-r} ${r}h${-(lw - 2 * r)}${a} ${-r} ${-r}v${-(lh - 2 * r)}${a} ${r} ${-r}Z")`;
}

/**
 * 탭을 가리키는 유리 렌즈. 누르면 떠올라 손가락을 따라오고, 놓으면 가까운 탭에 붙는다.
 * Safari에는 backdrop을 굴절시키는 기능이 없어서, 탭을 한 벌 더 그려 렌즈 안에서 확대하고
 * 바에는 렌즈 자리만큼 구멍을 내 뒤의 내용이 맑게 비치게 한다.
 */
function useLens(box: RefObject<HTMLDivElement>, index: number, side: boolean, off: boolean) {
  const s = useRef({ p: index, v: 0, to: index, l: 0, lv: 0, held: false, raf: 0, t: 0 });
  const paint = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const { p, v, l } = s.current;
    const lift = Math.max(0, l);
    const stretch = Math.min(0.22, Math.abs(v) * 0.022) * Math.min(1, lift);
    const long = 1 + stretch;
    const thin = 1 - stretch * 0.55;
    const [sx, sy] = side ? [thin, long] : [long, thin];
    const set = (k: string, n: number) => el.style.setProperty(k, n.toFixed(4));
    set("--p", p);
    set("--l", lift);
    set("--sx", sx);
    set("--sy", sy);
    el.toggleAttribute("data-lift", lift > 0.01);
    const w = el.clientWidth;
    const h = el.clientHeight;
    const cw = side ? w - PAD * 2 : (w - PAD * 2) / N;
    const ch = side ? (h - PAD * 2) / N : h - PAD * 2;
    const at = PAD + (p + 0.5) * (side ? ch : cw);
    const hole = off
      ? "none"
      : holed(w, h, side ? w / 2 : at, side ? at : h / 2, (cw + GROW_X * 2 * lift) * sx, (ch + GROW_Y * 2 * lift) * sy);
    el.style.setProperty("--hole", hole);
    el.style.setProperty("--hole-bg", lift > 0.01 ? hole : "none");
  }, [box, side, off]);

  const run = useCallback(() => {
    const st = s.current;
    if (st.raf) return;
    st.t = performance.now();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = (now: number) => {
      let dt = Math.min(0.05, Math.max(0.001, (now - st.t) / 1000));
      st.t = now;
      if (calm) {
        st.p = st.to;
        st.l = st.v = st.lv = 0;
      }
      for (; dt > 0; dt -= 0.004) {
        const d = Math.min(dt, 0.004);
        const [k, c] = st.held ? [900, 50] : [330, 27];
        st.v += (k * (st.to - st.p) - c * st.v) * d;
        st.p += st.v * d;
        // 목적지에 닿을 때까지는 떠 있다가 내려앉는다
        const up = st.held || Math.abs(st.to - st.p) > 0.12 ? 1 : 0;
        st.lv += (420 * (up - st.l) - 26 * st.lv) * d;
        st.l += st.lv * d;
      }
      const rest = !st.held && Math.abs(st.to - st.p) < 0.002 && Math.abs(st.v) < 0.02 && Math.abs(st.l) < 0.005 && Math.abs(st.lv) < 0.05;
      if (rest) {
        st.p = st.to;
        st.v = st.l = st.lv = 0;
      }
      paint();
      st.raf = rest ? 0 : requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  }, [paint]);

  useLayoutEffect(() => {
    s.current.to = index;
    paint();
    if (s.current.p !== index) run();
  }, [index, paint, run]);
  useEffect(() => {
    const st = s.current;
    const ro = new ResizeObserver(paint);
    ro.observe(box.current!);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(st.raf);
      st.raf = 0;
    };
  }, [box, paint]);

  return { s, run };
}

function Items() {
  return (
    <>
      {TABS.map(([id, label]) => (
        <span key={id} className="tab-item">
          <Icon n={id} size={25} />
          <span>{label}</span>
        </span>
      ))}
    </>
  );
}

/** Liquid Glass 탭 바. 검색을 누르면 탭이 한 점으로 모이고 검색창이 펼쳐진다 */
export function TabBar({ side }: { side: boolean }) {
  const { tab } = useAtomValue(navAtom);
  const nav = useNav();
  const [min, setMin] = useAtom(barsMinAtom);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [last, setLast] = useState<Tab>("home");
  if (tab !== "search" && last !== tab) setLast(tab);
  const searching = tab === "search";
  const shown = searching ? last : tab;
  const collapsed = !side && (searching || min);
  const index = Math.max(0, TABS.findIndex(([id]) => id === shown));
  const { s, run } = useLens(box, index, side, collapsed || (searching && side));

  const pick = (i: number) => {
    if (min && !searching) return setMin(false);
    nav.tab(TABS[i][0]);
  };
  /** 손가락 위치를 탭 번호로. 양 끝에서는 고무줄처럼 조금만 더 간다 */
  const at = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const v = side ? (e.clientY - r.top - PAD) / ((r.height - PAD * 2) / N) : (e.clientX - r.left - PAD) / ((r.width - PAD * 2) / N);
    const p = v - 0.5;
    const max = N - 1;
    return p < 0 ? Math.max(-0.14, p * 0.25) : p > max ? Math.min(max + 0.14, max + (p - max) * 0.25) : p;
  };
  const near = (p: number) => Math.max(0, Math.min(N - 1, Math.round(p)));
  const drop = (e: PointerEvent, go: boolean) => {
    if (!s.current.held) return;
    s.current.held = false;
    const i = go ? near(at(e)) : index;
    s.current.to = i;
    run();
    if (go) pick(i);
  };

  return (
    <nav className="tabbar" data-search={(searching && !side) || undefined} data-min={collapsed || undefined} aria-label="탭 바">
      <div
        ref={box}
        className="tabs"
        data-off={(searching && side) || undefined}
        style={{ "--i": index } as React.CSSProperties}
        onPointerDown={(e) => {
          if (collapsed || e.button !== 0 || !e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          s.current.held = true;
          s.current.to = at(e);
          run();
        }}
        onPointerMove={(e) => {
          if (!s.current.held) return;
          const p = at(e);
          if (near(p) !== near(s.current.to)) navigator.vibrate?.(4);
          s.current.to = p;
        }}
        onPointerUp={(e) => drop(e, true)}
        onPointerCancel={(e) => drop(e, false)}
      >
        <span className="glass tabs-bg" />
        <span className="tabs-base" aria-hidden>
          <Items />
        </span>
        <span className="lens" aria-hidden>
          <span className="lens-glass" />
          <span className="lens-view">
            <span className="lens-track">
              <Items />
            </span>
          </span>
          <span className="lens-rim" />
        </span>
        {TABS.map(([id, label], i) => (
          <button
            key={id}
            aria-label={label}
            aria-current={tab === id ? "page" : undefined}
            data-shown={shown === id || undefined}
            // 손가락·마우스는 위에서 처리했고, 키보드와 VoiceOver, 접힌 상태의 탭만 여기로 온다
            onClick={(e) => (collapsed || e.detail === 0) && pick(i)}
          />
        ))}
      </div>
      <div className="glass search-pill">
        {searching && !side ? (
          <SearchField inputRef={input} />
        ) : (
          <button
            aria-label="검색"
            aria-current={searching ? "page" : undefined}
            onClick={() => {
              flushSync(() => nav.tab("search"));
              // 손짓 안에서 바로 초점을 줘야 iOS가 키보드를 올린다
              input.current?.focus({ preventScroll: true });
            }}
          >
            <Icon n="search" size={23} />
          </button>
        )}
      </div>
    </nav>
  );
}
