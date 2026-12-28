"use client";

import { atom, type useStore } from "jotai";
import type { PlaylistInput } from "@/lib/backend/types";
import { uid } from "@/lib/format";
import type { PlaylistItem } from "@/lib/types";
import type { IconName } from "./iconNames";

/**
 * 시트 · 대화 상자 · 메뉴. 공통 로직(actions.ts)은 "무엇을 물어볼지"만 정하고,
 * 어떻게 생겼는지는 android/ios의 LayerHost가 각자 그린다.
 */
export type Store = ReturnType<typeof useStore>;

export interface MItem {
  label: string;
  icon?: IconName;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
  /** 이 항목 앞에서 묶음을 나눈다 */
  section?: boolean;
  run: () => void;
}

export interface Option {
  label: string;
  value: string;
  danger?: boolean;
}

export type LayerSpec =
  | { type: "confirm"; title: string; message?: string; ok: string; danger?: boolean }
  | { type: "choose"; title: string; message?: string; options: Option[] }
  | { type: "form"; title: string; ok: string; initial: PlaylistInput }
  | { type: "pick"; title: string; excludeId?: string }
  | { type: "urls"; target: string }
  | { type: "video"; item: PlaylistItem; playlistTitle?: string }
  | { type: "install" }
  | { type: "menu"; items: MItem[]; anchor: DOMRect | null; title?: string; subtitle?: string; thumb?: string; preview?: boolean };

export type Layer = LayerSpec & { id: string; closing: boolean; resolve: (v: unknown) => void };
export type LayerOf<T extends LayerSpec["type"]> = Extract<Layer, { type: T }>;

export const layersAtom = atom<Layer[]>([]);

/** 닫히는 애니메이션이 끝날 때까지 화면에 남겨두는 시간 */
export const LAYER_EXIT_MS = 300;

export function ask<T>(store: Store, spec: LayerSpec) {
  return new Promise<T | undefined>((resolve) => {
    store.set(layersAtom, (l) => [...l, { ...spec, id: uid(), closing: false, resolve: resolve as (v: unknown) => void }]);
  });
}

export function closeLayer(store: Store, id: string, value?: unknown) {
  const layer = store.get(layersAtom).find((l) => l.id === id);
  if (!layer || layer.closing) return;
  store.set(layersAtom, (l) => l.map((x) => (x.id === id ? { ...x, closing: true } : x)));
  layer.resolve(value);
  setTimeout(() => store.set(layersAtom, (l) => l.filter((x) => x.id !== id)), LAYER_EXIT_MS);
}
