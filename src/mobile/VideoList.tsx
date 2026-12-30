"use client";

import { List } from "os-native-ui";
import { useEffect, useLayoutEffect, useRef, type MutableRefObject, type ReactNode } from "react";
import type { PlaylistItem } from "@/lib/types";
import type { usePlaylistPage } from "./usePlaylistPage";

type Page = ReturnType<typeof usePlaylistPage>;

export interface VideoRowProps {
  it: PlaylistItem;
  i: number;
  /** 언제나 지금 화면의 상태 */
  page: MutableRefObject<Page>;
  selecting: boolean;
  checked: boolean;
  /** 밀어서 지우기를 쓰는지 */
  swipe: boolean;
}

/** 모든 행에 똑같이 주는 값 */
export function useRows(p: Page) {
  const page = useRef(p);
  useLayoutEffect(() => {
    page.current = p;
  });
  return { page, selecting: !!p.sel, swipe: !p.readOnly && !p.sel };
}

/** 패키지는 진동을 부르지 않는다. 행을 집거나 자리를 바꿀 때 목록에 남는 표시를 보고 울린다 */
function useHaptics(reorder: boolean) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !reorder || !navigator.vibrate) return;
    let picked = 0;
    const seen = new MutationObserver((records) => {
      for (const { type, target } of records) {
        if (type === "attributes") {
          const { dragging, moving } = (target as HTMLElement).dataset;
          if (dragging === undefined || moving === undefined) continue;
          picked = performance.now();
          navigator.vibrate(12);
        } else if (performance.now() - picked > 60 && el.querySelector("[data-moving][data-dragging]")) navigator.vibrate(4);
      }
    });
    seen.observe(el, { attributes: true, attributeFilter: ["data-dragging"], subtree: true });
    // 자리가 바뀔 때마다 읽어 줄 말이 바뀐다
    const status = el.querySelector(":scope > [role=status]");
    if (status) seen.observe(status, { childList: true, characterData: true, subtree: true });
    return () => seen.disconnect();
  }, [reorder]);
  return ref;
}

/** 동영상 목록. onMove를 주면 행마다 순서를 바꾸는 손잡이가 생긴다 */
export function VideoList({ onMove, children }: { onMove?: (from: number, to: number) => void; children: ReactNode }) {
  const ref = useHaptics(!!onMove);
  return (
    <List
      ref={ref}
      className="videos"
      aria-label="동영상"
      reorder={
        onMove && {
          onMove,
          labels: { handle: "순서 바꾸기", up: "위로", down: "아래로", position: (n, count) => `${count}개 중 ${n}번째` },
        }
      }
    >
      {children}
    </List>
  );
}
