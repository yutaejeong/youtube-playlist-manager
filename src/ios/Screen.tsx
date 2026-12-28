"use client";

import { useAtomValue, useSetAtom } from "jotai";
import { useRef, useState, type ReactNode } from "react";
import { usePullRefresh } from "@/mobile/gestures";
import type { IconName } from "@/mobile/iconNames";
import { useAmbient } from "./ambient";
import { scrollState } from "./flow";
import { Icon } from "./icons";
import { Marquee } from "./Marquee";
import { barsMinAtom, isSplit, layoutAtom } from "./state";

export interface BarItem {
  icon?: IconName;
  label: string;
  /** 기호 대신 글자로 보여줄 때 */
  text?: boolean;
  tint?: boolean;
  disabled?: boolean;
  onClick: (el: HTMLElement) => void;
}

function BarGroup({ items, className = "" }: { items: BarItem[]; className?: string }) {
  if (!items.length) return null;
  return (
    <div className={`glass bar-group ${className}`} data-tint={items.some((i) => i.tint) || undefined}>
      {items.map((b) => (
        <button key={b.label} aria-label={b.label} disabled={b.disabled} data-text={b.text || undefined} onClick={(e) => b.onClick(e.currentTarget)}>
          {b.text || !b.icon ? b.label : <Icon n={b.icon} size={b.icon === "back" ? 21 : 22} />}
        </button>
      ))}
    </div>
  );
}

export function Spinner() {
  return (
    <span className="spinner" role="status" aria-label="불러오는 중">
      {Array.from({ length: 8 }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

/** 떠 있는 유리 버튼 + 큰 제목. 제목이 스크롤되어 사라지면 가운데에 작은 제목이 나타난다 */
export function Screen({
  title,
  large = true,
  onBack,
  lead = [],
  trail = [],
  onRefresh,
  toolbar,
  art,
  children,
}: {
  title: string;
  large?: boolean;
  onBack?: () => void;
  lead?: BarItem[];
  trail?: BarItem[];
  onRefresh?: () => Promise<unknown>;
  toolbar?: ReactNode;
  /** 화면 위쪽 색을 뽑을 그림 */
  art?: string;
  children: ReactNode;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const [past, setPast] = useState(false);
  const [edge, setEdge] = useState(false);
  // 나란히 놓인 두 화면은 상태 표시줄을 함께 쓰므로 같은 색이어야 한다
  const ambient = useAmbient(isSplit(useAtomValue(layoutAtom)) ? undefined : art);
  const setMin = useSetAtom(barsMinAtom);
  const last = useRef(0);
  usePullRefresh(scroll, onRefresh);
  const leading: BarItem[] = [...(onBack ? [{ icon: "back" as const, label: "뒤로", onClick: onBack }] : []), ...lead];
  return (
    <div className="screen" style={ambient} data-past={past || undefined} data-edge={edge || undefined}>
      <div
        ref={scroll}
        className="scroll"
        data-scroll
        onScroll={(e) => {
          if (e.target !== e.currentTarget) return;
          const el = e.currentTarget;
          const at = scrollState(el);
          if (!at) return;
          const { y, max } = at;
          setEdge(y > 6);
          if (large && y < 120) el.style.setProperty("--gone", String(Math.min(1, Math.max(0, (y - 14) / 34))));
          if (large) setPast(y > 50);
          else {
            // 본문의 제목이 바 뒤로 지나간 뒤에 작은 제목을 보인다
            const h1 = el.querySelector(".hero h1")?.getBoundingClientRect();
            const bar = el.parentElement!.querySelector(".nav-title")!.getBoundingClientRect();
            setPast(h1 ? h1.bottom < bar.bottom : y > 120);
          }
          const d = y - last.current;
          if (y < 24) setMin(false);
          else if (Math.abs(d) > 6 && max > 160 && y < max - 8) setMin(d > 0);
          last.current = y;
        }}
      >
        <div className="content">
          {large && <h1 className="large-title">{title}</h1>}
          {children}
        </div>
      </div>
      <span className="ptr" aria-hidden>
        <Spinner />
      </span>
      <header className="navbar">
        <BarGroup items={leading} className="lead" />
        <h2 className="nav-title" aria-hidden={!past}>
          <Marquee text={title} />
        </h2>
        <BarGroup items={trail} className="trail" />
      </header>
      {toolbar}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon n={icon} size={52} />
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Loading() {
  return (
    <div className="empty">
      <Spinner />
    </div>
  );
}
