"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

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
  useEffect(() => {
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>("[data-autofocus], input, textarea, .btn-accent");
    first?.focus();
    if (first instanceof HTMLInputElement) first.select();
  }, []);
  return (
    <div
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
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        ref={ref}
        role="alertdialog"
        aria-modal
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
            className="flex shrink-0 justify-end gap-2 border-t border-[var(--stroke)] px-6 py-6 [&>*]:flex-1 sm:[&>*]:flex-none sm:[&>*]:min-w-[120px]"
            style={{ background: "var(--chrome-solid)" }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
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
          <button
            className="btn btn-accent"
            style={danger ? { background: "var(--danger)" } : undefined}
            onClick={() => close({ ok: true, checked })}
          >
            {okLabel}
          </button>
          <button className="btn" onClick={() => close({ ok: false, checked })}>
            {cancelLabel}
          </button>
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
  return (
    <Dialog
      title={title}
      onClose={() => close(undefined)}
      footer={
        <>
          <button className="btn btn-accent" disabled={!!err} onClick={submit}>
            {okLabel}
          </button>
          <button className="btn" onClick={() => close(undefined)}>
            취소
          </button>
        </>
      }
    >
      {label && <div className="mb-2 text-[13px] text-fg2">{label}</div>}
      {multiline ? (
        <textarea
          className="input min-h-[140px] font-mono text-[12px]"
          value={v}
          placeholder={placeholder}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
          }}
        />
      ) : (
        <input
          className="input"
          value={v}
          placeholder={placeholder}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
      )}
      {err && v && <div className="mt-1.5 text-[12px] text-danger">{err}</div>}
    </Dialog>
  );
}
