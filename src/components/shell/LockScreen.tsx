"use client";

import { ArrowRight20Regular, ShieldCheckmark16Regular } from "@fluentui/react-icons";
import { Button } from "os-native-ui";
import { useEffect, useState } from "react";
import { GOOGLE_CLIENT_ID } from "@/lib/auth";
import { AppIcon } from "../icons";
import { Wallpaper } from "./Wallpaper";

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function LockScreen({
  onGoogle,
  onDemo,
  busy,
  error,
  dark,
  unlockName,
  onUnlock,
}: {
  onGoogle: () => void;
  onDemo: () => void;
  busy: boolean;
  error: string | null;
  dark: boolean;
  unlockName?: string;
  onUnlock?: () => void;
}) {
  const [phase, setPhase] = useState<"lock" | "signin">("lock");
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Tab") setPhase("signin");
    };
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(t);
      window.removeEventListener("keydown", key);
    };
  }, []);

  useEffect(() => {
    if (error) setPhase("signin");
  }, [error]);

  const time = now ? `${now.getHours() % 12 || 12}:${now.getMinutes().toString().padStart(2, "0")}` : "";
  const date = now ? now.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" }) : "";

  return (
    <div className="fixed inset-0 overflow-hidden text-white" onClick={() => setPhase("signin")}>
      <div
        className="absolute inset-0 transition-all duration-500"
        style={{ filter: phase === "signin" ? "blur(28px) brightness(.8)" : "none", transform: phase === "signin" ? "scale(1.08)" : "none" }}
      >
        <Wallpaper dark={dark} />
      </div>
      <div className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,20,60,.28), rgba(0,10,40,.12) 45%, rgba(0,10,40,.35))" }} />

      <div
        className="absolute inset-x-0 top-[calc(12vh+var(--sat))] flex flex-col items-center transition-all duration-500"
        style={{ opacity: phase === "lock" ? 1 : 0, transform: phase === "lock" ? "none" : "translateY(-60px)" }}
        aria-hidden={phase !== "lock"}
      >
        <div className="font-display text-[96px] font-semibold leading-none drop-shadow-sm sm:text-[120px]" style={{ fontWeight: 600 }}>
          {time}
        </div>
        <div className="mt-3 text-[20px] font-medium drop-shadow-sm">{date}</div>
      </div>

      {phase === "lock" && (
        <div className="absolute inset-x-0 bottom-[calc(4rem+var(--sab))] text-center text-[13px] text-white/85">
          클릭하거나 아무 키나 눌러 시작하세요
        </div>
      )}

      {phase === "signin" && (
        <div
          className="anim-fade absolute inset-0 flex flex-col items-center justify-center overflow-y-auto px-6"
          style={{ paddingTop: "var(--sat)", paddingBottom: "var(--sab)" }}
          onClick={(e) => e.stopPropagation()}>
          <div className="flex h-[168px] w-[168px] items-center justify-center rounded-full bg-white/15 shadow-lg backdrop-blur">
            <AppIcon size={104} />
          </div>
          <h1 className="mt-6 font-display text-[28px] font-semibold drop-shadow-sm">
            {unlockName ?? "YouTube 탐색기"}
          </h1>
          <p className="mt-1 text-center text-[14px] text-white/85">
            {unlockName ? "잠겨 있습니다" : "YouTube 플레이리스트를 Windows 파일 탐색기처럼 관리하세요"}
          </p>

          <div className="mt-8 flex w-[300px] flex-col gap-2.5">
            {onUnlock ? (
              <Button variant="primary" size="large" className="w-full" onClick={onUnlock} autoFocus>
                잠금 해제 <ArrowRight20Regular />
              </Button>
            ) : (
              <>
                <Button
                  size="large"
                  className="w-full !border-white/20 !bg-white !text-[#1b1b1b] hover:!bg-white/90 disabled:opacity-45"
                  icon={<GoogleG />}
                  loading={busy}
                  disabled={!GOOGLE_CLIENT_ID}
                  onClick={onGoogle}
                  autoFocus
                >
                  Google 계정으로 로그인
                </Button>
                <Button
                  size="large"
                  className="w-full !border-white/20 !bg-white/15 !text-white hover:!bg-white/25 disabled:opacity-45"
                  disabled={busy}
                  onClick={onDemo}
                >
                  로그인 없이 데모로 둘러보기
                </Button>
              </>
            )}
            {error && (
              <div className="rounded-[6px] bg-black/35 px-3 py-2 text-[12.5px] leading-[18px] text-white backdrop-blur">{error}</div>
            )}
            {!onUnlock && (
              <div className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-[16px] text-white/75">
                <ShieldCheckmark16Regular className="mt-px shrink-0" />
                <span>
                  플레이리스트 읽기·편집을 위해 YouTube 계정 관리 권한을 요청합니다. 액세스 토큰은 이 브라우저 탭에만 저장되고 서버로 전송되지 않습니다.
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
