import type { useStore } from "jotai";
import type { Loc } from "@/lib/types";
import { activeTabIdAtom, focusedWinAtom, tabsAtom, windowsAtom, type WinId } from "@/store/atoms";

type Store = ReturnType<typeof useStore>;

export function showWindow(store: Store, id: WinId) {
  store.set(windowsAtom, (w) => {
    const top = Math.max(...Object.values(w).map((x) => x.z));
    return { ...w, [id]: { ...w[id], open: true, min: false, z: top + 1 } };
  });
  store.set(focusedWinAtom, id);
}

/** 탐색기 창을 열고 현재 탭에서 위치 이동 */
export function navigateExplorer(store: Store, loc: Loc, opts: { search?: string } = {}) {
  showWindow(store, "explorer");
  const tabs = store.get(tabsAtom);
  const activeId = store.get(activeTabIdAtom) ?? tabs[0]?.id;
  store.set(
    tabsAtom,
    tabs.map((t) => {
      if (t.id !== activeId) return t;
      const history = [...t.history.slice(0, t.index + 1), loc].slice(-50);
      return {
        ...t,
        history,
        index: history.length - 1,
        sel: [],
        anchor: null,
        focus: null,
        renaming: null,
        search: opts.search ?? "",
      };
    }),
  );
}
