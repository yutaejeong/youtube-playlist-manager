/*
 * 로그인 유지(서버 전용).
 * Google 갱신 토큰을 암호화해 HttpOnly 쿠키에 담는다. 서버에는 아무것도 저장하지 않는다.
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE = "ytpm-session";
/** 브라우저가 허용하는 최대 기간(400일). 갱신할 때마다 다시 늘어난다 */
const MAX_AGE = 400 * 24 * 60 * 60;

export interface ServerSession {
  refreshToken: string;
  /** 로그인할 때마다 새로 만드는 값. 다른 탭에서 계정을 바꿨는지 알아보는 데 쓴다 */
  sid: string;
}

const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";

const key = () => Buffer.from(hkdfSync("sha256", clientSecret, "", "ytpm-session-cookie", 32));

function seal(session: ServerSession) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(session), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64url");
}

function open(value: string): ServerSession | null {
  try {
    const buf = Buffer.from(value, "base64url");
    const d = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(buf.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8"));
  } catch {
    return null; // 변조되었거나 클라이언트 보안 비밀번호가 바뀐 쿠키
  }
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/auth",
} as const;

export function readSession(): ServerSession | null {
  const value = cookies().get(COOKIE)?.value;
  return value ? open(value) : null;
}

export function writeSession(session: ServerSession) {
  cookies().set(COOKIE, seal(session), { ...cookieOptions, maxAge: MAX_AGE });
}

export function clearSession() {
  cookies().set(COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

export const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export const succeed = (body: unknown) => NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });

/** 다른 사이트가 보낸 요청과 설정이 빠진 배포를 거른다. 문제가 없으면 null */
export function rejectRequest(req: Request) {
  // 다른 출처에서는 이 헤더를 붙일 수 없다
  if (req.headers.get("X-Requested-With") !== "ytpm") return fail("forbidden", 403);
  if (!clientId || !clientSecret) return fail("not_configured", 500);
  return null;
}

/** Google 토큰 엔드포인트 호출. 연결하지 못하면 status 0 */
export async function googleToken(params: Record<string, string>): Promise<{ status: number; body: any }> {
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
      cache: "no-store",
    });
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch {
    return { status: 0, body: null };
  }
}
