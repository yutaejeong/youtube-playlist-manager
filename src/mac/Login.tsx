"use client";

import { Button } from "os-native-ui";
import { useEffect, useState } from "react";
import { AppIcon, GoogleG } from "@/components/icons";
import { GOOGLE_CLIENT_ID } from "@/lib/auth";
import { Backdrop } from "./Backdrop";

export function Login({ dark, busy, error, onGoogle, onDemo, unlock }: { dark: boolean; busy: boolean; error: string | null; onGoogle: () => void; onDemo: () => void; unlock?: { name: string; run: () => void } }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <main className="login">
      <Backdrop dark={dark} />
      <div className="login-clock" aria-hidden>
        <span>{now.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" })}</span>
        <b>
          {now.getHours() % 12 || 12}:{String(now.getMinutes()).padStart(2, "0")}
        </b>
      </div>
      <div className="login-user">
        <span className="avatar">
          <AppIcon size={52} />
        </span>
        <h1>{unlock?.name ?? "YouTube 탐색기"}</h1>
        {unlock ? (
          <Button className="pill" onClick={unlock.run} autoFocus>
            잠금 해제
          </Button>
        ) : (
          <>
            <Button className="pill" data-main icon={<GoogleG />} loading={busy} disabled={!GOOGLE_CLIENT_ID} onClick={onGoogle} autoFocus>
              Google 계정으로 로그인
            </Button>
            <Button className="pill" disabled={busy} onClick={onDemo}>
              로그인 없이 데모로 둘러보기
            </Button>
            {error && (
              <p role="alert" className="login-error">
                {error}
              </p>
            )}
            <p>플레이리스트를 읽고 편집하려고 YouTube 계정 관리 권한을 요청합니다. 로그인 정보는 암호화해 이 브라우저에만 저장하고 서버에는 저장하지 않습니다.{" "}<a href="/privacy" style={{ color: "inherit", textDecoration: "underline" }}>개인정보처리방침</a></p>
          </>
        )}
      </div>
    </main>
  );
}
