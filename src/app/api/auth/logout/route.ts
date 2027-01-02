import { clearSession, rejectRequest, succeed } from "@/server/googleSession";

/** 이 브라우저에서만 로그아웃한다. Google 권한을 취소하면 다른 기기까지 로그아웃되므로 쿠키만 지운다 */
export async function POST(req: Request) {
  const rejected = rejectRequest(req);
  if (rejected) return rejected;
  clearSession();
  return succeed({ ok: true });
}
