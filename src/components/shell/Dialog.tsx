"use client";

import { Button, Dialog as NativeDialog, TextField, type Action } from "os-native-ui";
import { useStore } from "jotai";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { isMac } from "@/lib/keys";
import { focusedWinAtom } from "@/store/atoms";

interface DialogProps {
  title: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  actions: readonly Action[];
  onClose: () => void;
  width?: number;
}

/** 닫히는 동안에는 false. DialogHost가 준다 */
export const DialogOpen = createContext(true);

/** 열릴 때 초점을 줄 곳. 입력이 있으면 입력, 없으면 기본 단추다. macOS에서는 파괴적인 단추가 기본 단추(Return)가 되지 않는다 */
function focusFirst(el: HTMLElement | null | undefined) {
  const first = el?.querySelector<HTMLElement>(`[data-autofocus], input, textarea, .nui-button[data-variant=primary]${isMac() ? ":not([data-tone=danger])" : ""}`) ?? (isMac() ? el : null);
  first?.focus();
  if (first instanceof HTMLInputElement) first.select();
}

export function Dialog(props: DialogProps) {
  return isMac() ? <MacSheet {...props} /> : <WindowsDialog {...props} />;
}

function WindowsDialog({ title, icon, children, actions, onClose, width = 460 }: DialogProps) {
  const open = useContext(DialogOpen);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => focusFirst(body.current?.closest<HTMLElement>("dialog")), []);
  return (
    // 대화 상자에서 누른 키가 뒤의 탐색기로 가지 않게 한다
    <div className="contents" onKeyDown={(e) => e.stopPropagation()}>
      <NativeDialog
        open={open}
        onOpenChange={(o) => !o && onClose()}
        alert
        title={
          <span className="flex items-center gap-3">
            {icon}
            {title}
          </span>
        }
        actions={actions}
        style={{ maxWidth: width, width: "100%" }}
      >
        <div ref={body}>{children}</div>
      </NativeDialog>
    </div>
  );
}

/** macOS의 시트는 앞쪽 윈도우 위에 뜬다. 윈도우가 없으면 화면 가운데의 알림 창이 된다 */
function MacSheet({ title, icon, children, actions, onClose, width = 460 }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const store = useStore();
  const open = useContext(DialogOpen);
  const [host] = useState(() => document.querySelector<HTMLElement>(`[data-win="${CSS.escape(store.get(focusedWinAtom) ?? "")}"]:not([data-min])`));
  useEffect(() => focusFirst(ref.current), []);
  if (!open) return null;
  const dialog = (
    <div
      data-dialog-back={host ? "sheet" : "alert"}
      className="anim-fade fixed inset-0 z-[900] flex items-center justify-center bg-black/30 p-4"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (e.metaKey && e.key === ".")) onClose();
      }}
    >
      <div
        ref={ref}
        role="alertdialog"
        tabIndex={-1}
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
        <div data-dialog-footer className="flex shrink-0 gap-2">
          {actions.map((a, i) => (
            <Button
              key={i}
              variant={a.role === "confirm" ? "primary" : "secondary"}
              tone={a.tone ?? (a.role === "confirm" ? "accent" : undefined)}
              disabled={a.disabled}
              onClick={() => {
                a.onSelect?.();
                onClose();
              }}
            >
              {a.label}
            </Button>
          ))}
        </div>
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
      actions={[
        { role: "confirm", label: okLabel, tone: danger ? "danger" : "accent", onSelect: () => close({ ok: true, checked }) },
        { role: "cancel", label: cancelLabel },
      ]}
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
      actions={[
        { role: "confirm", label: okLabel, disabled: !!err, onSelect: submit },
        { role: "cancel", label: "취소" },
      ]}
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
