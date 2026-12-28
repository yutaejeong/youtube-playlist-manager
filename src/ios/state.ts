import { atom } from "jotai";

/**
 * compact   iPhone: 아래 떠 있는 탭 바
 * duo       iPhone Duo 바깥 화면: 바를 옆에 세로로
 * duo-wide  iPhone Duo 안쪽 화면(가로): 분할 보기 + 옆 세로 바
 * duo-tall  iPhone Duo 안쪽 화면(세로): 분할 보기 + 아래 탭 바
 * pad       iPadOS: 떠 있는 사이드바
 */
export type Layout = "compact" | "duo" | "duo-wide" | "duo-tall" | "pad";
export const layoutAtom = atom<Layout>("compact");
/** 아래로 스크롤하면 탭 바가 작아진다 */
export const barsMinAtom = atom(false);
export const queryAtom = atom("");

export function pickLayout(w: number, h: number): Layout {
  // Duo는 두 화면 모두 가로세로 비율이 약 1.42~1.45로, 다른 iPhone(1.78 이상)·iPad(짧은 변 744 이상)와 구분된다.
  const short = Math.min(window.screen.width, window.screen.height);
  const ratio = Math.max(window.screen.width, window.screen.height) / short;
  if (short >= 440 && short < 700 && ratio < 1.6) {
    if (short < 560) return "duo";
    if (w < 560) return "compact"; // 안쪽 화면에서 다른 앱과 나란히 쓸 때
    return w > h ? "duo-wide" : "duo-tall";
  }
  return w >= 700 && h >= 500 ? "pad" : "compact";
}

export const isSplit = (l: Layout) => l === "duo-wide" || l === "duo-tall";
