"use client";

import { useAtom } from "jotai";
import { Button, Progress } from "os-native-ui";
import { AppIcon } from "@/components/icons";
import { useProgress } from "@/components/shell/Hosts";
import { formatNumber } from "@/lib/format";
import { toastsAtom } from "@/store/atoms";
import { Icon } from "./icons";

/** 오른쪽 위에서 나타나는 알림 */
export function Banners() {
  const [list, setList] = useAtom(toastsAtom);
  const drop = (id: string) => setList((l) => l.filter((x) => x.id !== id));
  return (
    <div className="banners" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="banner glass" data-kind={t.kind}>
          <button className="round" aria-label="알림 닫기" onClick={() => drop(t.id)}>
            <Icon n="close" size={9} />
          </button>
          <span className="banner-icon">{t.kind === "error" ? <Icon n="warning" size={26} /> : <AppIcon size={34} />}</span>
          <div>
            <strong>{t.title}</strong>
            {t.message && <p>{t.message}</p>}
          </div>
          {t.action && (
            <Button
              size="small"
              onClick={() => {
                t.action!.run();
                drop(t.id);
              }}
            >
              {t.action.label}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}

/** 복사·이동 진행 윈도우 */
export function CopyProgress() {
  const progress = useProgress();
  if (!progress) return null;
  const { p, pct, remainSec, visible, cancel } = progress;
  return (
    <div className="progress-back">
      {visible && (
        <div className="progress-win glass" role="dialog" aria-label="작업 진행률">
          <AppIcon size={40} />
          <div>
            <strong>
              {p.title}
              {p.to && ` (${p.from ? `${p.from} → ` : ""}${p.to})`}
            </strong>
            <div className="bar">
              <Progress aria-label="작업 진행률" value={pct} tone={p.cancelled ? "warning" : "accent"} />
              <button className="round" aria-label="취소" title="취소" disabled={p.cancelled} onClick={cancel}>
                <Icon n="close" size={9} />
              </button>
            </div>
            <small>
              {p.detail || "준비 중…"} · {formatNumber(p.total - p.done)}개 남음{remainSec !== null && p.done > 0 ? ` · 약 ${remainSec}초` : ""}
            </small>
          </div>
        </div>
      )}
    </div>
  );
}
