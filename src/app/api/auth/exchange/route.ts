import { randomUUID } from "node:crypto";
import { fail, googleToken, rejectRequest, succeed, writeSession } from "@/server/googleSession";

/** 로그인 팝업이 준 일회용 코드를 토큰으로 바꾸고, 갱신 토큰은 쿠키에 넣는다 */
export async function POST(req: Request) {
  const rejected = rejectRequest(req);
  if (rejected) return rejected;

  const code = (await req.json().catch(() => null))?.code;
  if (typeof code !== "string" || !code) return fail("bad_request", 400);

  // 팝업 방식에서 받은 코드의 redirect_uri는 항상 "postmessage"다
  const { status, body } = await googleToken({ grant_type: "authorization_code", code, redirect_uri: "postmessage" });
  if (status !== 200 || !body?.access_token || !body.refresh_token) {
    console.error("auth/exchange", status, body?.error);
    return fail("exchange_failed", 502);
  }
  const sid = randomUUID();
  writeSession({ refreshToken: body.refresh_token, sid });
  return succeed({ accessToken: body.access_token, expiresIn: body.expires_in, sid });
}
