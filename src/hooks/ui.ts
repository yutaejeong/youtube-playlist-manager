"use client";

import { useSetAtom, useStore } from "jotai";
import { useCallback, useMemo, type ReactNode } from "react";
import { uid } from "@/lib/format";
import { dialogsAtom, menuAtom, toastsAtom, type MenuItem, type Toast } from "@/store/atoms";

type Store = ReturnType<typeof useStore>;

export function pushToast(store: Store, t: Omit<Toast, "id">, ms = 6000) {
  const id = uid();
  store.set(toastsAtom, (list) => [...list.slice(-3), { ...t, id, ms }]);
  setTimeout(() => store.set(toastsAtom, (list) => list.filter((x) => x.id !== id)), ms);
}

export function openDialog<T = unknown>(store: Store, render: (close: (v?: T) => void) => ReactNode) {
  return new Promise<T | undefined>((resolve) => {
    const id = uid();
    store.set(dialogsAtom, (list) => [
      ...list,
      {
        id,
        render: render as (close: (v?: unknown) => void) => ReactNode,
        resolve: resolve as (v: unknown) => void,
      },
    ]);
  });
}

export function useToast() {
  const store = useStore();
  return useCallback((t: Omit<Toast, "id">, ms?: number) => pushToast(store, t, ms), [store]);
}

export function useDialog() {
  const store = useStore();
  return useCallback(
    <T,>(render: (close: (v?: T) => void) => ReactNode) => openDialog<T>(store, render),
    [store],
  );
}

export function useContextMenu() {
  const setMenu = useSetAtom(menuAtom);
  return useMemo(
    () => ({
      open(e: { clientX: number; clientY: number }, items: MenuItem[], quick?: MenuItem[]) {
        setMenu({ x: e.clientX, y: e.clientY, items, quick });
      },
      openBelow(el: HTMLElement, items: MenuItem[], minWidth?: number) {
        const r = el.getBoundingClientRect();
        setMenu({ x: r.left, y: r.bottom + 4, items, minWidth, pullDown: true });
      },
      close() {
        setMenu(null);
      },
    }),
    [setMenu],
  );
}
