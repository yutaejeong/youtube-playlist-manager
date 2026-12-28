"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { RouteEntry } from "./nav";

export type PageState = "under" | "active" | "exit";

/** 제스처로 이미 화면 밖까지 밀어낸 뒤에는 나가는 애니메이션을 또 보여주지 않는다 */
export const popControl = { skipExit: false };

/**
 * 네이티브 내비게이션 스택. 지나온 화면을 그대로 살려두어 스크롤 위치가 유지된다.
 * 움직임은 각 디자인의 CSS가 .page[data-state]로 정한다.
 */
export function StackView({
  entries,
  root,
  render,
  exitMs,
}: {
  entries: RouteEntry[];
  root: ReactNode;
  render: (r: RouteEntry) => ReactNode;
  exitMs: number;
}) {
  const [prev, setPrev] = useState(entries);
  const [exiting, setExiting] = useState<RouteEntry | null>(null);
  if (prev !== entries) {
    const keys = new Set(entries.map((e) => e.key));
    const gone = prev.filter((e) => !keys.has(e.key));
    setPrev(entries);
    // 뒤로 간 경우에만 (다른 항목으로 바꾼 경우는 바로 교체)
    setExiting(gone.length && entries.length < prev.length && !popControl.skipExit ? gone[gone.length - 1] : null);
    popControl.skipExit = false;
  }
  useEffect(() => {
    if (!exiting) return;
    const t = setTimeout(() => setExiting(null), exitMs);
    return () => clearTimeout(t);
  }, [exiting, exitMs]);

  const page = (key: string, state: PageState, node: ReactNode, isRoot = false) => (
    <div key={key} className="page" data-state={state} data-root={isRoot || undefined} aria-hidden={state !== "active" || undefined}>
      {node}
    </div>
  );
  return (
    <div className="stack">
      {root !== null && page("root", entries.length ? "under" : "active", root, true)}
      {entries.map((e, i) => page(e.key, i === entries.length - 1 ? "active" : "under", render(e)))}
      {exiting && page(exiting.key, "exit", render(exiting))}
    </div>
  );
}
