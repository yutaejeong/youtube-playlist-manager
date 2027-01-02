import { clearSession, fail, googleToken, readSession, rejectRequest, succeed, writeSession } from "@/server/googleSession";

/** 쿠키의 갱신 토큰으로 새 액세스 토큰을 받는다 */
export async function POST(req: Request) {
  const rejected = rejectRequest(req);
  if (rejected) return rejected;

  const session = readSession();
  if (!session) return fail("signed_out", 401);

  const { status, body } = await googleToken({ grant_type: "refresh_token", refresh_token: session.refreshToken });
  if (body?.error === "invalid_grant") {
    // 만료되었거나 사용자가 Google 계정에서 권한을 거두었다
    clearSession();
    return fail("signed_out", 401);
  }
  if (status !== 200 || !body?.access_token) {
    // 일시적인 오류일 수 있으므로 로그인은 그대로 둔다
    console.error("auth/refresh", status, body?.error);
    return fail("refresh_failed", 502);
  }
  writeSession({ ...session, refreshToken: body.refresh_token ?? session.refreshToken });
  return succeed({ accessToken: body.access_token, expiresIn: body.expires_in, sid: session.sid });
}
