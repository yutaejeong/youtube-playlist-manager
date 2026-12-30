"use client";

import { useCallback, useEffect, useState, type ComponentType } from "react";
import { currentOS, type OS } from "@/lib/platform";

type AppRoot = ComponentType<{ onReady: () => void }>;

/** 기기마다 자기 번들 하나만 내려받는다 */
const LOAD: Record<OS, () => Promise<{ default: AppRoot }>> = {
  android: () => import("@/android/AndroidRoot"),
  ios: () => import("@/ios/IosRoot"),
  macos: () => import("@/mac/MacRoot"),
  windows: () => import("@/components/WindowsRoot"),
};

/** 로고가 번쩍이고 사라지지 않을 만큼만 보여준다 (페이지를 연 시점부터 잰다) */
const MIN_BOOT_MS = 1100;

export function BootLoader({ children }: { children: React.ReactNode }) {
  const [App, setApp] = useState<AppRoot | null>(null);
  const [phase, setPhase] = useState<"boot" | "fade" | "done">("boot");
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    LOAD[currentOS()]()
      .then((m) => setApp(() => m.default))
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  // 부팅 화면이 걷힐 때 상태 표시줄 색도 함께 바뀌도록 알린다
  useEffect(() => {
    if (phase === "fade") window.dispatchEvent(new Event("boot-fade"));
  }, [phase]);

  const onReady = useCallback(() => {
    setTimeout(
      () => {
        setPhase("fade");
        setTimeout(() => setPhase("done"), 400);
      },
      Math.max(0, MIN_BOOT_MS - performance.now()),
    );
  }, []);

  return (
    <>
      {App && <App onReady={onReady} />}
      {phase !== "done" && (
        <div id="boot" data-done={phase === "fade" ? "" : undefined} role="status" aria-label="시작하는 중">
          {children}
          {failed && (
            <div className="b-fail">
              <span>앱을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.</span>
              <button onClick={() => window.location.reload()}>다시 시도</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
