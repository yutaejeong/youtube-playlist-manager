"use client";

import { useAtom, useSetAtom, useStore, useAtomValue } from "jotai";
import { Menu, Toaster, useToast, type MenuEntry } from "os-native-ui";
import { useEffect, useRef, type ReactNode } from "react";
import { progressAtom, toastsAtom, type Toast } from "@/store/atoms";
import type { IconName } from "./iconNames";
import { closeLayer, type Layer, type LayerOf } from "./layers";

type IconOf = (n: IconName) => ReactNode;

/** 층 하나를 os-native-ui의 Dialog, Sheet, Menu에 잇는 값. 바깥 누르기, Escape, 끌어 닫기는 모두 onOpenChange로 온다 */
export function useLayer(l: Layer) {
  const store = useStore();
  const close = (v?: unknown) => closeLayer(store, l.id, v);
  return { close, modal: { open: !l.closing, onOpenChange: (open: boolean) => void (open || close()) } };
}

/** 시트가 열릴 때 닫기 단추 대신 이 입력에 초점을 준다. React의 autoFocus는 속성을 남기지 않아 <dialog>가 알지 못한다 */
export const focusFirst = (el: HTMLElement | null) => el?.setAttribute("autofocus", "");

/** 누른 단추 곁에 뜨는 메뉴. anchor를 주면 단추 대신 그 자리에 뜬다 */
export function LayerMenu({ l, icon, anchor = l.anchor, className }: { l: LayerOf<"menu">; icon: IconOf; anchor?: DOMRect | null; className?: string }) {
  const { modal } = useLayer(l);
  const items = l.items.flatMap((m, i): MenuEntry[] => {
    const item = {
      label: m.label,
      icon: m.icon && icon(m.icon),
      tone: m.danger ? ("danger" as const) : undefined,
      disabled: m.disabled,
      checked: m.checked,
      radio: m.checked !== undefined,
      onSelect: () => {
        modal.onOpenChange(false);
        m.run();
      },
    };
    return m.section && i > 0 ? ["separator", item] : [item];
  });
  return <Menu {...modal} label={l.title ?? "메뉴"} anchor={anchor} items={items} blockOutsideClick className={className} />;
}

/** 알림은 한 자리만 쓴다. 새 알림이 앞의 것을 바로 밀어내고, 작업 진행도 같은 자리에 뜬다 */
const KEY = "app";
const tones = { info: "neutral", success: "success", error: "danger" } as const;

function Bridge({ icon }: { icon?: (kind: NonNullable<Toast["kind"]>) => ReactNode }) {
  const [toasts, setToasts] = useAtom(toastsAtom);
  const progress = useAtomValue(progressAtom);
  const setProgress = useSetAtom(progressAtom);
  const { show, dismiss } = useToast();
  const working = useRef<number | null>(null);
  const t = toasts[toasts.length - 1];
  useEffect(() => {
    if (progress) {
      working.current = show({
        key: KEY,
        title: progress.title,
        description: progress.total > 1 ? `${progress.done} / ${progress.total}` : progress.detail,
        progress: progress.total > 1 ? progress.done / progress.total : "indeterminate",
        action: progress.cancelled ? undefined : { label: "취소", onSelect: () => setProgress((p) => p && { ...p, cancelled: true }) },
      });
      return;
    }
    if (working.current !== null) dismiss(working.current);
    working.current = null;
    if (!t) return;
    // 보인 뒤로는 시간과 닫기를 os-native-ui가 맡는다
    setToasts([]);
    show({
      key: KEY,
      title: t.title,
      description: t.message,
      icon: icon?.(t.kind ?? "info"),
      tone: tones[t.kind ?? "info"],
      action: t.action && { label: t.action.label, onSelect: t.action.run },
      duration: t.ms ?? 6000,
    });
  }, [progress, t, show, dismiss, icon, setProgress, setToasts]);
  return null;
}

export function Toasts(p: { icon?: (kind: NonNullable<Toast["kind"]>) => ReactNode }) {
  return (
    <Toaster label="알림" closeLabel="닫기">
      <Bridge {...p} />
    </Toaster>
  );
}
