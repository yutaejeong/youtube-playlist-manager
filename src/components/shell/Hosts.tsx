"use client";

import { ArrowRight16Regular, CheckmarkCircle20Filled, Dismiss16Regular, ErrorCircle20Filled, Info20Filled } from "@fluentui/react-icons";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Button, Menu, Progress, Toaster, useToast, type MenuEntry } from "os-native-ui";
import { useEffect, useRef, useState } from "react";
import { formatNumber } from "@/lib/format";
import { dialogsAtom, dragHintAtom, menuAtom, progressAtom, toastsAtom, type DialogState, type MenuItem, type MenuState } from "@/store/atoms";
import { AppIcon, FolderIcon } from "../icons";
import { DialogOpen } from "./Dialog";

/* ───────────── 컨텍스트 메뉴 ───────────── */

const entries = (items: MenuItem[]): MenuEntry[] =>
  items.map((it) =>
    it.divider
      ? "separator"
      : {
          label: it.label,
          icon: it.icon,
          hint: it.shortcut,
          tone: it.danger ? "danger" : undefined,
          disabled: it.disabled,
          checked: it.checked,
          items: it.submenu && (entries(it.submenu) as MenuEntryItem["items"]),
          onSelect: it.onClick,
        },
  );
type MenuEntryItem = Exclude<MenuEntry, "separator">;

export function MenuHost() {
  const [menu, setMenu] = useAtom(menuAtom);
  // 닫히는 애니메이션이 도는 동안에도 내용이 남아 있어야 한다
  const last = useRef(menu);
  if (menu) last.current = menu;
  const m = last.current;
  useEffect(() => {
    const close = () => setMenu(null);
    window.addEventListener("blur", close);
    return () => window.removeEventListener("blur", close);
  }, [setMenu]);
  // 좌표에 뜬 메뉴는 스크롤하면 닫힌다. 메뉴를 연 누르기가 항목을 고르며 목록을 움직이기도 해서, 그 scroll이 지나간 뒤에 연다
  const [ready, setReady] = useState<MenuState | null>(null);
  useEffect(() => {
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => setReady(menu))));
    return () => cancelAnimationFrame(frame);
  }, [menu]);
  if (!m) return null;
  return (
    <Menu
      key={`${m.x},${m.y}`}
      open={!!menu && ready === menu}
      onOpenChange={(open) => !open && setMenu(null)}
      anchor={m}
      label="메뉴"
      items={entries(m.items)}
      actions={m.quick?.map((q) => ({ label: q.label ?? "", icon: q.icon, disabled: q.disabled, onSelect: q.onClick }))}
      actionLabels={false}
      style={{ minWidth: m.minWidth }}
    />
  );
}

/* ───────────── 알림 ───────────── */

const toastKind = {
  info: { tone: "accent", icon: <Info20Filled /> },
  success: { tone: "success", icon: <CheckmarkCircle20Filled /> },
  error: { tone: "danger", icon: <ErrorCircle20Filled /> },
} as const;

function ToastBridge() {
  const [toasts, setToasts] = useAtom(toastsAtom);
  const { show } = useToast();
  useEffect(() => {
    if (!toasts.length) return;
    // 보인 뒤로는 시간과 닫기를 os-native-ui가 맡는다
    setToasts([]);
    for (const t of toasts) {
      show({
        title: t.title,
        description: t.message,
        ...toastKind[t.kind ?? "info"],
        action: t.action && { label: t.action.label, onSelect: t.action.run },
        duration: t.ms ?? 6000,
      });
    }
  }, [toasts, setToasts, show]);
  return null;
}

export function ToastHost() {
  return (
    <Toaster label="알림" closeLabel="알림 닫기">
      <ToastBridge />
    </Toaster>
  );
}

/* ───────────── 진행률 (파일 복사 대화 상자) ───────────── */

export function useProgress() {
  const [p, setP] = useAtom(progressAtom);
  const [visible, setVisible] = useState(false);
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
  const cancel = () => setP((x) => (x ? { ...x, cancelled: true, detail: "취소하는 중..." } : x));
  return { p, pct, remainSec, visible, cancel };
}

export function ProgressHost() {
  const progress = useProgress();
  const [expanded, setExpanded] = useState(true);
  if (!progress) return null;
  const { p, pct, remainSec, visible, cancel } = progress;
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
              onClick={cancel}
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
            <Progress className="mt-3" aria-label="작업 진행률" value={pct} tone={p.cancelled ? "warning" : "accent"} />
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
              <Button variant="plain" onClick={() => setExpanded((v) => !v)}>
                {expanded ? "간단히" : "자세히"}
              </Button>
              <Button
                className="min-w-[96px]"
                disabled={p.cancelled}
                onClick={cancel}
              >
                취소
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────── 대화 상자 ───────────── */

const DIALOG_EXIT_MS = 300;

export function DialogHost() {
  const [dialogs, setDialogs] = useAtom(dialogsAtom);
  // 닫힌 대화 상자는 사라지는 애니메이션이 끝날 때까지만 남는다
  const [closing, setClosing] = useState<DialogState[]>([]);
  return (
    <>
      {[...closing, ...dialogs].map((d) => (
        <DialogOpen.Provider key={d.id} value={!closing.includes(d)}>
          {d.render((v) => {
            d.resolve(v);
            if (closing.includes(d)) return;
            setDialogs((l) => l.filter((x) => x.id !== d.id));
            setClosing((l) => (l.includes(d) ? l : [...l, d]));
            setTimeout(() => setClosing((l) => l.filter((x) => x !== d)), DIALOG_EXIT_MS);
          })}
        </DialogOpen.Provider>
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
