"use client";

import { Button, TextField } from "os-native-ui";
import { useStore } from "jotai";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { isMac } from "@/lib/keys";
import { focusedWinAtom } from "@/store/atoms";

export function Dialog({
  title,
  icon,
  children,
  footer,
  onClose,
  width = 460,
}: {
  title: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const store = useStore();
  // macOS의 시트는 앞쪽 윈도우 위에 뜬다. 윈도우가 없으면 화면 가운데의 알림 창이 된다
  const [host] = useState(() => (isMac() ? document.querySelector<HTMLElement>(`[data-win="${CSS.escape(store.get(focusedWinAtom) ?? "")}"]:not([data-min])`) : null));
  useEffect(() => {
    const el = ref.current;
    // macOS에서는 파괴적인 단추가 기본 단추(Return)가 되지 않는다
    const first = el?.querySelector<HTMLElement>(`[data-autofocus], input, textarea, .nui-button[data-variant=primary]${isMac() ? ":not([data-tone=danger])" : ""}`) ?? (isMac() ? el : null);
    first?.focus();
    if (first instanceof HTMLInputElement) first.select();
  }, []);
  const dialog = (
    <div
      data-dialog-back={host ? "sheet" : "alert"}
      className="anim-fade fixed inset-0 z-[900] flex items-center justify-center bg-black/30 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          // 바깥을 누르면 Windows처럼 살짝 흔들림 대신 포커스만 유지
          ref.current?.animate(
            [{ transform: "scale(1)" }, { transform: "scale(1.012)" }, { transform: "scale(1)" }],
            { duration: 180 },
          );
        }
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (isMac() && e.metaKey && e.key === ".")) onClose();
      }}
    >
      <div
        ref={ref}
        role="alertdialog"
        tabIndex={isMac() ? -1 : undefined}
        aria-modal
        data-dialog
        className="anim-dialog flex max-h-[88vh] w-full flex-col overflow-hidden rounded-[8px] border border-[var(--stroke-soft)]"
        style={{ maxWidth: width, background: "var(--surface-2)", boxShadow: "var(--shadow-win)" }}
      >
        <div className="scroll flex-1 px-6 pb-6 pt-6">
          <div className="mb-3 flex items-center gap-3">
            {icon}
            <h2 className="font-display text-[20px] font-semibold leading-7">{title}</h2>
          </div>
          <div className="text-[14px] leading-5 text-fg">{children}</div>
        </div>
        {footer && (
          <div
            data-dialog-footer
            className="flex shrink-0 justify-end gap-2 border-t border-[var(--stroke)] px-6 py-6 [&>*]:flex-1 sm:[&>*]:flex-none sm:[&>*]:min-w-[120px]"
            style={{ background: "var(--chrome-solid)" }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
  return host ? createPortal(dialog, host) : dialog;
}

export function ConfirmDialog({
  title,
  message,
  okLabel = "확인",
  cancelLabel = "취소",
  danger,
  icon,
  close,
  checkbox,
}: {
  title: string;
  message: ReactNode;
  okLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  icon?: ReactNode;
  checkbox?: string;
  close: (v?: { ok: boolean; checked: boolean }) => void;
}) {
  const [checked, setChecked] = useState(false);
  return (
    <Dialog
      title={title}
      icon={icon}
      onClose={() => close({ ok: false, checked })}
      footer={
        <>
          <Button
            variant="primary"
            tone={danger ? "danger" : "accent"}
            onClick={() => close({ ok: true, checked })}
          >
            {okLabel}
          </Button>
          <Button onClick={() => close({ ok: false, checked })}>
            {cancelLabel}
          </Button>
        </>
      }
    >
      <div className="whitespace-pre-line">{message}</div>
      {checkbox && (
        <label className="mt-4 flex items-center gap-2 text-[13px]">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          {checkbox}
        </label>
      )}
    </Dialog>
  );
}

export function PromptDialog({
  title,
  label,
  defaultValue = "",
  okLabel = "확인",
  close,
  multiline,
  placeholder,
  validate,
}: {
  title: string;
  label?: ReactNode;
  defaultValue?: string;
  okLabel?: string;
  multiline?: boolean;
  placeholder?: string;
  validate?: (v: string) => string | null;
  close: (v?: string) => void;
}) {
  const [v, setV] = useState(defaultValue);
  const err = validate?.(v) ?? null;
  const submit = () => {
    if (!err) close(v);
  };
  const field = {
    ...(label ? { label } : { label: title, hideLabel: true as const }),
    value: v,
    placeholder,
    error: v ? err : null,
    onValueChange: setV,
  };
  return (
    <Dialog
      title={title}
      onClose={() => close(undefined)}
      footer={
        <>
          <Button variant="primary" disabled={!!err} onClick={submit}>
            {okLabel}
          </Button>
          <Button onClick={() => close(undefined)}>
            취소
          </Button>
        </>
      }
    >
      {multiline ? (
        <TextField
          multiline
          rows={7}
          className="[&_textarea]:!font-mono [&_textarea]:!text-[12px]"
          {...field}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
          }}
        />
      ) : (
        <TextField
          {...field}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
      )}
    </Dialog>
  );
}
