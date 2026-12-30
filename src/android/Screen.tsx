"use client";

import { IconButton as Button, PullToRefresh, type IconButtonProps } from "os-native-ui";
import { useState, type ReactNode } from "react";
import { pullProps } from "@/mobile/refresh";
import { Icon } from "./icons";
import type { IconName } from "@/mobile/iconNames";

export function IconButton({ n, ...rest }: { n: IconName } & Omit<IconButtonProps, "children">) {
  return (
    <Button {...rest}>
      <Icon n={n} />
    </Button>
  );
}

/** 앱 바 + 스크롤 영역. 큰 제목은 본문과 함께 올라가고, 다 올라가면 앱 바에 작은 제목이 나타난다 */
export function Screen({
  title,
  large = false,
  onBack,
  actions,
  bar,
  onRefresh,
  fab,
  children,
}: {
  title: string;
  large?: boolean;
  onBack?: () => void;
  actions?: ReactNode;
  /** 앱 바를 통째로 바꿀 때 (선택 모드, 검색창) */
  bar?: ReactNode;
  onRefresh?: () => Promise<unknown>;
  fab?: ReactNode;
  children: ReactNode;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [past, setPast] = useState(false);
  return (
    <div className="screen" data-scrolled={scrolled || undefined}>
      {bar ?? (
        <header className="bar">
          {onBack && <IconButton n="back" label="뒤로" onClick={onBack} />}
          <h1 className="bar-title" data-hide={!past || undefined} aria-hidden={!past}>
            {title}
          </h1>
          {actions}
        </header>
      )}
      <div
        className="scroll"
        data-scroll
        onScroll={(e) => {
          if (e.target !== e.currentTarget) return;
          const y = e.currentTarget.scrollTop;
          setScrolled(y > 4);
          setPast(y > 52);
        }}
      >
        <PullToRefresh {...pullProps(onRefresh)}>
          {large && <h1 className="large-title">{title}</h1>}
          {children}
        </PullToRefresh>
      </div>
      {fab}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon n={icon} size={48} />
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Loading({ rows = 8 }: { rows?: number }) {
  return (
    <div aria-label="불러오는 중" role="status">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="row skeleton">
          <span className="thumb" />
          <span className="row-text">
            <i />
            <i />
          </span>
        </div>
      ))}
    </div>
  );
}
