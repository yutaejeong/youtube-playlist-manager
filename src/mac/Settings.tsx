"use client";

import { useAtom, useAtomValue } from "jotai";
import { Button, Switch, TextField } from "os-native-ui";
import { useId, useState, type ReactNode } from "react";
import { useQuota } from "@/components/explorer/HomeView";
import { useResetDemo } from "@/components/explorer/useOpenSettings";
import { useWin } from "@/components/shell/windowFrame";
import { formatNumber } from "@/lib/format";
import { DAILY_QUOTA } from "@/lib/quota";
import { sessionAtom, settingsAtom } from "@/store/atoms";
import { Icon } from "./icons";
import { Lights, MacWindow } from "./MacWindow";
import { SETTINGS } from "./state";

const TABS = [
  { id: "general", label: "일반", icon: "settings" },
  { id: "list", label: "목록", icon: "queue" },
  { id: "quota", label: "할당량", icon: "quota" },
] as const;

function Field({ label, note, children }: { label: ReactNode; note?: string; children: ReactNode }) {
  return (
    <div className="set-row">
      <div>
        {label}
        {note && <small>{note}</small>}
      </div>
      {children}
    </div>
  );
}

function Toggle({ label, note, value, onChange }: { label: string; note?: string; value: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <Field label={<label htmlFor={id}>{label}</label>} note={note}>
      <Switch id={id} aria-label={label} checked={value} onCheckedChange={onChange} />
    </Field>
  );
}

function Body() {
  const win = useWin();
  const [s, set] = useAtom(settingsAtom);
  const mode = useAtomValue(sessionAtom)?.mode;
  const used = useQuota();
  const reset = useResetDemo();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("general");
  return (
    <div className="settings">
      <header onPointerDown={win.startDrag}>
        <Lights only="close" />
        <h1>{TABS.find((t) => t.id === tab)!.label}</h1>
        <div role="tablist" aria-label="설정">
          {TABS.map((t) => (
            <button key={t.id} id={`set-${t.id}`} role="tab" aria-selected={tab === t.id} aria-controls="set-panel" onClick={() => setTab(t.id)}>
              <Icon n={t.icon} size={20} />
              {t.label}
            </button>
          ))}
        </div>
      </header>
      <div id="set-panel" role="tabpanel" aria-labelledby={`set-${tab}`} className="scroll">
        {tab === "general" && (
          <div className="set-group">
            <Field label="화면 모드">
              <div className="theme-pick" role="radiogroup" aria-label="화면 모드">
                {(["system", "light", "dark"] as const).map((t) => (
                  <label key={t}>
                    <input type="radio" name="theme" checked={s.theme === t} onChange={() => set({ theme: t })} />
                    <span data-t={t} aria-hidden />
                    {t === "system" ? "자동" : t === "light" ? "라이트" : "다크"}
                  </label>
                ))}
              </div>
            </Field>
            <Toggle label="휴지통으로 보내기 전에 묻기" value={s.confirmDelete} onChange={(v) => set({ confirmDelete: v })} />
            {mode === "demo" && (
              <Field label="데모 데이터" note="샘플 플레이리스트를 처음 상태로 되돌립니다.">
                <Button onClick={reset}>초기화…</Button>
              </Field>
            )}
          </div>
        )}
        {tab === "list" && (
          <div className="set-group">
            <Toggle label="선택 확인란 보기" note="항목 옆 확인란으로 여러 개를 쉽게 고릅니다." value={s.checkboxes} onChange={(v) => set({ checkboxes: v })} />
            <Toggle label="사이드바 보기" value={s.showNav} onChange={(v) => set({ showNav: v })} />
            <Toggle label="미리보기 보기" value={s.showDetails} onChange={(v) => set({ showDetails: v })} />
            <Toggle label="미리보기에서 바로 재생" value={s.showPreview} onChange={(v) => set({ showPreview: v })} />
          </div>
        )}
        {tab === "quota" && (
          <div className="set-group">
            <Field label="오늘 남은 할당량" note="태평양 시간 자정에 초기화됩니다.">
              <span>
                {formatNumber(Math.max(0, s.dailyQuota - used))} / {formatNumber(s.dailyQuota)}
              </span>
            </Field>
            <Field label="일일 API 할당량" note={`Google Cloud 프로젝트의 할당량 (기본 ${formatNumber(DAILY_QUOTA)})`}>
              <TextField type="number" className="w-28 [&_input]:text-right" label="일일 API 할당량" hideLabel min={1000} step={1000} value={s.dailyQuota} onValueChange={(v) => set({ dailyQuota: Math.max(1000, Number(v) || DAILY_QUOTA) })} />
            </Field>
          </div>
        )}
      </div>
    </div>
  );
}

export function Settings() {
  return (
    <MacWindow id={SETTINGS} label="설정" fixed>
      <Body />
    </MacWindow>
  );
}
