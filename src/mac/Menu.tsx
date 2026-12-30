"use client";

import { useAtom } from "jotai";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { menuAtom, type MenuItem } from "@/store/atoms";
import { Icon } from "./icons";

const BAR = 30;

interface Props {
  items: MenuItem[];
  at: { left: number; top: number; flipX?: number; bottom?: number };
  minWidth?: number;
  label: string;
  onDone: () => void;
  /** 메뉴 막대에서 ←/→로 옆 메뉴로 갈 때 */
  onSide?: (dir: 1 | -1) => void;
  /** 하위 메뉴에서 ←로 돌아갈 때 */
  onBack?: () => void;
}

export function MenuPanel({ items, at, minWidth, label, onDone, onSide, onBack }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  // 그려지기 전에 아래 layout effect가 자리를 바로잡는다. visibility: hidden으로 숨기면 초점을 받지 못한다
  const [pos, setPos] = useState<CSSProperties>({ left: at.left, top: at.top });
  const [sub, setSub] = useState<{ i: number; left: number; top: number; flipX: number } | null>(null);
  const checks = items.some((i) => i.checked !== undefined);

  useLayoutEffect(() => {
    const r = ref.current!.getBoundingClientRect();
    const fitsRight = at.left + r.width <= window.innerWidth - 6;
    const left = fitsRight ? at.left : at.flipX !== undefined ? at.flipX - r.width : window.innerWidth - r.width - 6;
    const top = at.bottom !== undefined ? at.bottom - r.height : Math.min(at.top, window.innerHeight - r.height - 6);
    setPos({ left: Math.max(6, left), top: Math.max(BAR, top) });
  }, [at.left, at.top, at.flipX, at.bottom]);

  const buttons = () => Array.from(ref.current?.querySelectorAll<HTMLButtonElement>(":scope > [role^=menuitem]:not(:disabled)") ?? []);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);

  const openSub = (i: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setSub({ i, left: r.right - 4, top: r.top - 5, flipX: r.left + 4 });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.metaKey || e.ctrlKey) {
      // 새로 고침만 브라우저에 넘긴다. ⌘V를 막으면 paste 이벤트도 오지 않는다
      if (e.code !== "KeyR") e.preventDefault();
      return;
    }
    const list = buttons();
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    const go = (n: number) => list[(n + list.length) % list.length]?.focus();
    const cur = list[i];
    const index = cur ? Number(cur.dataset.i) : -1;
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i < 0 ? list.length - 1 : i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(list.length - 1);
    else if (e.key === "ArrowRight") {
      if (index >= 0 && items[index].submenu) openSub(index, cur);
      else onSide?.(1);
    } else if (e.key === "ArrowLeft") {
      if (onBack) onBack();
      else onSide?.(-1);
    } else if (e.key === "Escape" || e.key === "Tab") onDone();
    else if (e.key.length === 1 && e.key !== " ") {
      const hit = [...list.slice(i + 1), ...list].find((b) => b.textContent?.toLowerCase().startsWith(e.key.toLowerCase()));
      hit?.focus();
    } else return; // Enter와 Space는 단추가 받는다
    e.preventDefault();
  };

  return (
    <>
      <div ref={ref} className="mac-menu glass" role="menu" aria-label={label} tabIndex={-1} style={{ ...pos, minWidth }} onKeyDown={onKeyDown} onContextMenu={(e) => e.preventDefault()}>
        {items.map((it, i) =>
          it.divider ? (
            <div key={i} role="separator" />
          ) : (
            <button
              key={i}
              data-i={i}
              role={it.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
              aria-checked={it.checked}
              aria-haspopup={it.submenu ? "menu" : undefined}
              aria-expanded={it.submenu ? sub?.i === i : undefined}
              disabled={it.disabled}
              data-open={sub?.i === i || undefined}
              onPointerMove={(e) => {
                if (document.activeElement !== e.currentTarget && sub?.i !== i) e.currentTarget.focus({ preventScroll: true });
                if (it.submenu) sub?.i !== i && openSub(i, e.currentTarget);
                else if (sub) setSub(null);
              }}
              onClick={(e) => {
                if (it.submenu) return openSub(i, e.currentTarget);
                onDone();
                it.onClick?.();
              }}
            >
              {checks && <span className="mark">{it.checked && <Icon n="check" size={11} />}</span>}
              <span className="text">{it.label}</span>
              {it.shortcut && <kbd>{it.shortcut}</kbd>}
              {it.submenu && <Icon n="chevron" size={11} />}
            </button>
          ),
        )}
      </div>
      {sub && items[sub.i]?.submenu && (
        <MenuPanel
          key={sub.i}
          label={items[sub.i].label ?? ""}
          items={items[sub.i].submenu!}
          at={sub}
          onDone={onDone}
          onBack={() => {
            const i = sub.i;
            setSub(null);
            ref.current?.querySelector<HTMLButtonElement>(`:scope > [data-i="${i}"]`)?.focus();
          }}
        />
      )}
    </>
  );
}

/** 열린 메뉴가 바깥을 누르거나 창 크기가 바뀌면 닫히게 한다. 열린 동안 키는 메뉴만 받고, 닫힌 뒤 초점은 있던 곳으로 간다 */
export function useDismiss(open: boolean, close: () => void, keep = ".mac-menu") {
  const latest = useRef(close);
  latest.current = close;
  const from = useRef<HTMLElement | null>(null);
  // 메뉴는 effect에서 초점을 가져가므로 그보다 먼저 적어 둔다
  useLayoutEffect(() => {
    if (!open) return;
    from.current = document.activeElement as HTMLElement | null;
    // 메뉴가 초점을 가진 동안에도 목록의 선택은 앞쪽 색으로 남는다
    const list = from.current?.closest<HTMLElement>(".content");
    list?.setAttribute("data-menu", "");
    return () => list?.removeAttribute("data-menu");
  }, [open]);
  useEffect(() => {
    if (!open) return;
    // 메뉴의 빈 곳을 누르는 등으로 초점이 메뉴를 벗어나 있어도 뒤의 목록이 키를 받지 않는다
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.(".mac-menu")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Escape") return latest.current();
      const panels = document.querySelectorAll<HTMLElement>(".mac-menu");
      panels[panels.length - 1]?.focus({ preventScroll: true });
    };
    const down = (e: Event) => !(e.target as HTMLElement).closest?.(keep) && latest.current();
    const away = () => latest.current();
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("wheel", down, { capture: true, passive: true });
    window.addEventListener("resize", away);
    window.addEventListener("blur", away);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("wheel", down, true);
      window.removeEventListener("resize", away);
      window.removeEventListener("blur", away);
      if (!document.activeElement || document.activeElement === document.body) from.current?.focus({ preventScroll: true });
    };
  }, [open, keep]);
}

/** 컨텍스트 메뉴에는 단축키를 적지 않고, 못 쓰는 항목은 숨긴다. 오려두기·복사·붙여넣기만 흐리게 남긴다 */
function contextItems(items: MenuItem[]): MenuItem[] {
  const shown = items.filter((i) => i.divider || !i.disabled || /^(오려두기|복사|붙여넣기)$/.test(i.label ?? "")).map((i) => ({ ...i, shortcut: undefined, submenu: i.submenu && contextItems(i.submenu) }));
  return shown.filter((i, n) => !i.divider || (n > 0 && n < shown.length - 1 && !shown[n - 1].divider));
}

/** 상황에 맞는 메뉴와 도구 막대의 팝업 메뉴 */
export function MacMenuHost() {
  const [menu, setMenu] = useAtom(menuAtom);
  const close = () => setMenu(null);
  useDismiss(!!menu, close);
  if (!menu) return null;
  // Windows의 빠른 작업 줄은 메뉴 항목으로 편다. 이미 있는 항목은 되풀이하지 않는다
  const quick = (menu.quick ?? []).filter((q) => !(q.label?.startsWith("공유") && menu.items.some((i) => i.label === "링크 복사")));
  const all = quick.length ? [...menu.items, { divider: true }, ...quick] : menu.items;
  const items = menu.pullDown ? all : contextItems(all);
  return <MenuPanel key={`${menu.x},${menu.y}`} label="메뉴" items={items} at={{ left: menu.x, top: menu.y }} minWidth={menu.minWidth} onDone={close} />;
}
