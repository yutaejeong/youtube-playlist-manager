"use client";

import { atom, useStore } from "jotai";
import { useMemo } from "react";
import { uid } from "@/lib/format";
import type { Store } from "./layers";

export type Tab = "home" | "library" | "search" | "settings";
export type Route = { kind: "playlist"; id: string } | { kind: "recycle" };
export type RouteEntry = Route & { key: string };

export interface NavState {
  tab: Tab;
  stacks: Record<Tab, RouteEntry[]>;
}
const empty = (): NavState => ({ tab: "home", stacks: { home: [], library: [], search: [], settings: [] } });
export const navAtom = atom<NavState>(empty());
/** 크게 펼친 플레이어 */
export const playerExpandedAtom = atom(false);

const same = (a: Route, b: Route) => a.kind === b.kind && (a.kind !== "playlist" || a.id === (b as { id?: string }).id);

export function createNav(store: Store) {
  const patch = (tab: Tab, fn: (s: RouteEntry[]) => RouteEntry[], go = false) =>
    store.set(navAtom, (n) => ({ tab: go ? tab : n.tab, stacks: { ...n.stacks, [tab]: fn(n.stacks[tab]) } }));
  return {
    push(route: Route) {
      const { tab, stacks } = store.get(navAtom);
      const top = stacks[tab][stacks[tab].length - 1];
      if (top && same(top, route)) return;
      patch(tab, (s) => [...s, { ...route, key: uid() }]);
    },
    pop() {
      patch(store.get(navAtom).tab, (s) => s.slice(0, -1));
    },
    /** 이미 보고 있는 탭을 누르면 그 탭의 처음으로 (네이티브 탭 바 동작) */
    tab(tab: Tab) {
      const cur = store.get(navAtom);
      if (cur.tab === tab) patch(tab, () => []);
      else store.set(navAtom, { ...cur, tab });
    },
    /** 사이드바·목록 창에서 고르기: 쌓지 않고 바꾼다 */
    show(tab: Tab, route: Route) {
      patch(tab, (s) => (s.length === 1 && same(s[0], route) ? s : [{ ...route, key: uid() }]), true);
    },
    /** 삭제된 플레이리스트 화면을 모든 탭에서 치운다 */
    drop(id: string) {
      store.set(navAtom, (n) => {
        const stacks = { ...n.stacks };
        for (const t of Object.keys(stacks) as Tab[]) stacks[t] = stacks[t].filter((r) => !(r.kind === "playlist" && r.id === id));
        return { ...n, stacks };
      });
    },
    reset() {
      store.set(navAtom, empty());
      store.set(playerExpandedAtom, false);
    },
  };
}

export function useNav() {
  const store = useStore();
  return useMemo(() => createNav(store), [store]);
}
