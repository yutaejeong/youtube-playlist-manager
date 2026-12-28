"use client";

import {
  ArrowRight16Regular,
  Checkmark16Regular,
  CheckmarkCircle20Filled,
  ChevronRight16Regular,
  Dismiss16Regular,
  ErrorCircle20Filled,
  Info20Filled,
} from "@fluentui/react-icons";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatNumber } from "@/lib/format";
import {
  dialogsAtom,
  dragHintAtom,
  menuAtom,
  progressAtom,
  toastsAtom,
  type MenuItem,
} from "@/store/atoms";
import { AppIcon, FolderIcon } from "../icons";
import { TASKBAR_H } from "./Window";

/* ───────────── 컨텍스트 메뉴 ───────────── */

function MenuList({
  items,
  onDone,
  style,
  className = "",
  quick,
  minWidth,
}: {
  items: MenuItem[];
  onDone: () => void;
  style?: React.CSSProperties;
  className?: string;
  quick?: MenuItem[];
  minWidth?: number;
}) {
  const [openSub, setOpenSub] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<React.CSSProperties>(style ?? {});

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !style) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = document.querySelector("[data-taskbar]")?.getBoundingClientRect().top ?? window.innerHeight - TASKBAR_H;
    let left = Number(style.left ?? 0);
    let top = Number(style.top ?? 0);
    if (left + r.width > vw - 4) left = Math.max(4, vw - r.width - 4);
    if (top + r.height > vh - 4) top = Math.max(4, vh - r.height - 4);
    setPos({ ...style, left, top });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasIcons = items.some((i) => i.icon || i.checked !== undefined);

  return (
    <div
      ref={ref}
      className={`menu ${className}`}
      style={{ ...pos, minWidth }}
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
    >
      {quick && quick.length > 0 && (
        <>
          <div className="flex items-center gap-1 px-1 pb-1 pt-0.5">
            {quick.map((q, i) => (
              <button
                key={i}
                className="icon-btn"
                title={q.label}
                aria-label={q.label}
                disabled={q.disabled}
                onClick={() => {
                  onDone();
                  q.onClick?.();
                }}
              >
                {q.icon}
              </button>
            ))}
          </div>
          <div className="mx-[-4px] mb-1 h-px bg-[var(--stroke)]" />
        </>
      )}
      {items.map((it, i) =>
        it.divider ? (
          <div key={i} className="mx-[-4px] my-1 h-px bg-[var(--stroke)]" />
        ) : (
          <div key={i} className="relative" onMouseEnter={() => setOpenSub(it.submenu ? i : null)}>
            <button
              role="menuitem"
              className="menu-item"
              disabled={it.disabled}
              data-open={openSub === i}
              style={it.danger ? { color: "var(--danger)" } : undefined}
              onClick={() => {
                if (it.submenu) {
                  setOpenSub(i);
                  return;
                }
                onDone();
                it.onClick?.();
              }}
            >
              {hasIcons && (
                <span className="flex w-4 shrink-0 items-center justify-center text-fg">
                  {it.checked ? <Checkmark16Regular /> : it.icon}
                </span>
              )}
              <span className="flex-1 truncate">{it.label}</span>
              {it.shortcut && <span className="ml-6 text-[12px] text-fg3">{it.shortcut}</span>}
              {it.submenu && <ChevronRight16Regular className="ml-4 text-fg2" />}
            </button>
            {it.submenu && openSub === i && (
              <SubMenu items={it.submenu} onDone={onDone} />
            )}
          </div>
        ),
      )}
    </div>
  );
}

function SubMenu({ items, onDone }: { items: MenuItem[]; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [flip, setFlip] = useState(false);
  useLayoutEffect(() => {
    const r = ref.current?.getBoundingClientRect();
    if (r && r.right > window.innerWidth - 4) setFlip(true);
  }, []);
  return (
    <div ref={ref} className="absolute top-[-5px]" style={flip ? { right: "100%" } : { left: "100%" }}>
      <MenuList items={items} onDone={onDone} className="!absolute !left-1 max-h-[60vh] overflow-auto scroll" />
    </div>
  );
}

export function MenuHost() {
  const [menu, setMenu] = useAtom(menuAtom);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      const t = e.target as HTMLElement;
      if (t?.closest?.(".menu")) return;
      setMenu(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    const t = setTimeout(() => {
      window.addEventListener("pointerdown", close, true);
      window.addEventListener("wheel", close, true);
    });
    window.addEventListener("keydown", key, true);
    window.addEventListener("blur", () => setMenu(null), { once: true });
    window.addEventListener("resize", () => setMenu(null), { once: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("wheel", close, true);
      window.removeEventListener("keydown", key, true);
    };
  }, [menu, setMenu]);
  if (!menu) return null;
  return (
    <MenuList
      key={`${menu.x},${menu.y}`}
      items={menu.items}
      quick={menu.quick}
      minWidth={menu.minWidth}
      style={{ left: menu.x, top: menu.y }}
      onDone={() => setMenu(null)}
    />
  );
}

/* ───────────── 알림 ───────────── */

export function ToastHost() {
  const [toasts, setToasts] = useAtom(toastsAtom);
  return (
    <div
      className="pointer-events-none fixed right-3 z-[950] flex w-[364px] max-w-[calc(100vw-24px)] flex-col gap-2"
      style={{ bottom: "calc(var(--taskbar-h) + 12px)", right: "max(12px, var(--sar))" }}
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="anim-toast acrylic pointer-events-auto rounded-[8px] p-3 pr-2"
          style={{ background: "var(--menu)", boxShadow: "var(--shadow-menu)" }}
        >
          <div className="mb-2 flex items-center gap-2 text-[12px] text-fg2">
            <AppIcon size={16} />
            <span className="flex-1">YouTube 탐색기</span>
            <button
              className="icon-btn !h-6 !w-6"
              aria-label="알림 닫기"
              onClick={() => setToasts((l) => l.filter((x) => x.id !== t.id))}
            >
              <Dismiss16Regular />
            </button>
          </div>
          <div className="flex gap-2.5 pr-2">
            <span className="mt-[1px] shrink-0">
              {t.kind === "error" ? (
                <ErrorCircle20Filled className="text-danger" />
              ) : t.kind === "success" ? (
                <CheckmarkCircle20Filled className="text-success" />
              ) : (
                <Info20Filled className="text-accent" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold leading-5">{t.title}</div>
              {t.message && (
                <div className="mt-1 whitespace-pre-line break-words text-[12.5px] leading-[18px] text-fg2">
                  {t.message}
                </div>
              )}
              {t.action && (
                <button
                  className="btn mt-3 w-full"
                  onClick={() => {
                    t.action!.run();
                    setToasts((l) => l.filter((x) => x.id !== t.id));
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ───────────── 진행률 (파일 복사 대화 상자) ───────────── */

export function ProgressHost() {
  const [p, setP] = useAtom(progressAtom);
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(true);
  useEffect(() => {
    if (!p) {
      setVisible(false);
      return;
    }
    const t = setTimeout(() => setVisible(true), 350);
    return () => clearTimeout(t);
  }, [p?.id, p]);
  if (!p) return null;
  const pct = p.total ? Math.min(100, Math.floor((p.done / p.total) * 100)) : 0;
  const elapsed = (Date.now() - p.startedAt) / 1000;
  const rate = p.done / Math.max(elapsed, 0.1);
  const remainSec = rate > 0 ? Math.ceil((p.total - p.done) / rate) : null;
  return (
    <div className="fixed inset-0 z-[880]" style={{ cursor: "progress" }}>
      {visible && (
        <div
          className="anim-dialog absolute left-1/2 top-[22%] w-[460px] max-w-[calc(100vw-24px)] -translate-x-1/2 overflow-hidden rounded-[8px]"
          style={{ background: "var(--surface-2)", boxShadow: "var(--shadow-win)", cursor: "default" }}
          role="dialog"
          aria-label="작업 진행률"
        >
          <div className="flex h-8 items-center gap-2 pl-3 text-[12px]" style={{ background: "var(--chrome-solid)" }}>
            <AppIcon size={16} />
            <span className="flex-1">{pct}% 완료</span>
            <button
              className="flex h-8 w-[46px] items-center justify-center hover:bg-[#c42b1c] hover:text-white"
              aria-label="취소"
              onClick={() => setP((x) => (x ? { ...x, cancelled: true, detail: "취소하는 중..." } : x))}
            >
              <Dismiss16Regular />
            </button>
          </div>
          <div className="px-5 pb-5 pt-4">
            <div className="text-[13px] text-fg2">
              {p.title}
              {p.from && p.to ? (
                <>
                  {" "}
                  <b className="text-accent">{p.from}</b>
                  <ArrowRight16Regular className="mx-1 inline" />
                  <b className="text-accent">{p.to}</b>
                </>
              ) : p.to ? (
                <>
                  {" "}
                  → <b className="text-accent">{p.to}</b>
                </>
              ) : null}
            </div>
            <div className="mt-1 font-display text-[22px] font-semibold">{pct}% 완료</div>
            <div className="relative mt-3 h-[3px] overflow-hidden rounded-full bg-[var(--stroke-2)]">
              <div
                className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300"
                style={{ width: `${Math.max(pct, 2)}%`, background: p.cancelled ? "var(--warning)" : "var(--accent)" }}
              />
            </div>
            {expanded && (
              <dl className="mt-4 grid grid-cols-[110px_1fr] gap-y-1 text-[12.5px]">
                <dt className="text-fg2">이름:</dt>
                <dd className="truncate">{p.detail || "준비 중..."}</dd>
                <dt className="text-fg2">남은 시간:</dt>
                <dd>{remainSec !== null && p.done > 0 ? `약 ${remainSec}초` : "계산 중..."}</dd>
                <dt className="text-fg2">남은 항목:</dt>
                <dd>{formatNumber(p.total - p.done)}개</dd>
              </dl>
            )}
            <div className="mt-4 flex items-center justify-between">
              <button className="tool text-fg2" onClick={() => setExpanded((v) => !v)}>
                {expanded ? "간단히" : "자세히"}
              </button>
              <button
                className="btn"
                disabled={p.cancelled}
                onClick={() => setP((x) => (x ? { ...x, cancelled: true, detail: "취소하는 중..." } : x))}
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────── 대화 상자 ───────────── */

export function DialogHost() {
  const [dialogs, setDialogs] = useAtom(dialogsAtom);
  return (
    <>
      {dialogs.map((d) => (
        <div key={d.id}>
          {d.render((v) => {
            setDialogs((l) => l.filter((x) => x.id !== d.id));
            d.resolve(v);
          })}
        </div>
      ))}
    </>
  );
}

/* ───────────── 드래그 안내 ───────────── */

export function DragHint() {
  const hint = useAtomValue(dragHintAtom);
  const setHint = useSetAtom(dragHintAtom);
  useEffect(() => {
    const clear = () => setHint(null);
    window.addEventListener("dragend", clear);
    window.addEventListener("drop", clear);
    return () => {
      window.removeEventListener("dragend", clear);
      window.removeEventListener("drop", clear);
    };
  }, [setHint]);
  if (!hint) return null;
  return (
    <div
      className="pointer-events-none fixed z-[1100] flex items-center gap-1.5 rounded-[4px] border px-2 py-1 text-[12px]"
      style={{
        left: hint.x + 18,
        top: hint.y + 22,
        background: "var(--menu-solid)",
        borderColor: "var(--stroke-2)",
        boxShadow: "var(--shadow-menu)",
      }}
    >
      <FolderIcon size={16} />
      <span>{hint.text}</span>
    </div>
  );
}
