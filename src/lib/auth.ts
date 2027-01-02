/*
 * Google Identity Services(코드 모델)로 로그인합니다.
 * 액세스 토큰은 이 탭에만 두고, 로그인을 유지하는 갱신 토큰은 서버(src/app/api/auth)가 HttpOnly 쿠키로 관리합니다.
 */

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
export const YT_SCOPE = "https://www.googleapis.com/auth/youtube";

const TOKEN_KEY = "ytpm-token";

interface StoredToken {
  accessToken: string;
  expiresAt: number;
  sid: string;
}

declare global {
  interface Window {
    google?: any;
  }
}

let scriptPromise: Promise<void> | null = null;

export function loadGis(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Google 로그인 스크립트를 불러오지 못했습니다."));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/** 서버가 로그인 정보를 갖고 있지 않다 (로그아웃, 만료, 권한 취소) */
export class SignedOutError extends Error {}

async function callAuth(path: "exchange" | "refresh" | "logout", body?: unknown) {
  const res = await fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "ytpm" },
    body: JSON.stringify(body ?? {}),
  });
  if (res.ok) return res.json();
  if (res.status === 401) throw new SignedOutError("로그인이 만료되었습니다. 다시 로그인해 주세요.");
  const error = (await res.json().catch(() => null))?.error;
  throw new Error(
    error === "not_configured"
      ? "서버에 Google 로그인 설정(GOOGLE_CLIENT_SECRET)이 없습니다."
      : "Google 로그인 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.",
  );
}

/** 이 탭이 쓰고 있는 로그인. 다른 탭에서 다른 계정으로 바꾸면 달라진다 */
let currentSid: string | null = null;

function storeResponse(r: { accessToken: string; expiresIn: number; sid: string }): StoredToken {
  const token = { accessToken: r.accessToken, expiresAt: Date.now() + (Number(r.expiresIn) - 60) * 1000, sid: r.sid };
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify(token));
  currentSid = r.sid;
  return token;
}

/** 팝업으로 로그인한다. 사용자가 누른 직후에 불러야 팝업이 막히지 않는다 */
export async function login(opts: { selectAccount?: boolean } = {}): Promise<void> {
  await loadGis();
  const code = await new Promise<string>((resolve, reject) => {
    const client = window.google.accounts.oauth2.initCodeClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: YT_SCOPE,
      include_granted_scopes: true,
      select_account: opts.selectAccount ?? false,
      ux_mode: "popup",
      callback: (resp: any) => {
        if (resp.error) {
          reject(new Error(resp.error_description || resp.error));
          return;
        }
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(resp, YT_SCOPE)) {
          reject(new Error("YouTube 계정 관리 권한을 허용해야 플레이리스트를 관리할 수 있습니다."));
          return;
        }
        resolve(resp.code);
      },
      error_callback: (err: any) => {
        reject(
          new Error(
            err?.type === "popup_closed"
              ? "로그인 창이 닫혔습니다."
              : err?.type === "popup_failed_to_open"
                ? "팝업이 차단되었습니다. 브라우저에서 팝업을 허용해 주세요."
                : err?.message || "로그인에 실패했습니다.",
          ),
        );
      },
    });
    client.requestCode();
  });
  storeResponse(await callAuth("exchange", { code }));
}

function loadToken(): StoredToken | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as StoredToken;
    if (t.sid && t.expiresAt > Date.now()) {
      currentSid = t.sid;
      return t;
    }
  } catch {}
  return null;
}

let refreshing: Promise<string> | null = null;

/**
 * 쓸 수 있는 액세스 토큰. 만료되었으면 서버에서 조용히 새로 받는다.
 * rejected: 방금 401을 받은 토큰. 만료 전이라도 이 토큰은 다시 쓰지 않는다
 */
export function getAccessToken(rejected?: string): Promise<string> {
  const t = loadToken();
  if (t && t.accessToken !== rejected) return Promise.resolve(t.accessToken);
  // 여러 요청이 한꺼번에 와도 한 번만 갱신한다
  refreshing ??= (async () => {
    const before = currentSid;
    const next = storeResponse(await callAuth("refresh"));
    if (before && before !== next.sid) {
      // 다른 탭에서 다시 로그인했다. 화면의 계정과 토큰의 계정이 어긋나지 않게 새로 연다
      window.location.reload();
      return new Promise<string>(() => {});
    }
    return next.accessToken;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function logout() {
  // 갱신 중이면 그 응답이 쿠키를 다시 만들지 않게 끝난 뒤에 지운다
  await refreshing?.catch(() => {});
  sessionStorage.removeItem(TOKEN_KEY);
  currentSid = null;
  await callAuth("logout");
}
