"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

const GAP = 40;
/** px/s */
const SPEED = 36;

/** 자리에 다 들어가지 않는 글은 전광판처럼 왼쪽으로 흘려 보여준다 */
export function Marquee({ text }: { text: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const one = useRef<HTMLSpanElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const on = () => {
      const len = one.current!.offsetWidth;
      setW(len > box.current!.clientWidth + 1 ? len : 0);
    };
    on();
    const ro = new ResizeObserver(on);
    ro.observe(box.current!);
    ro.observe(one.current!);
    return () => ro.disconnect();
  }, [text]);
  return (
    // 20%는 처음에 멈춰 있는 시간 (ios.css의 marquee)
    <span ref={box} className="marquee" data-run={w > 0 || undefined} style={{ "--run": `${-(w + GAP)}px`, "--dur": `${((w + GAP) / SPEED / 0.8).toFixed(1)}s` } as CSSProperties}>
      <span key={text}>
        <span ref={one}>{text}</span>
        {w > 0 && (
          <span aria-hidden style={{ marginLeft: GAP }}>
            {text}
          </span>
        )}
      </span>
    </span>
  );
}
