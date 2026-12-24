/* Google Identity Services(토큰 모델)로 브라우저에서 바로 액세스 토큰을 받습니다. */

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
export const YT_SCOPE = "https://www.googleapis.com/auth/youtube";

const TOKEN_KEY = "ytpm-token";

export interface StoredToken {
  accessToken: string;
  expiresAt: number;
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

export function requestAccessToken(opts: { prompt?: "" | "consent" | "select_account"; hint?: string } = {}) {
  return new Promise<StoredToken>((resolve, reject) => {
    loadGis()
      .then(() => {
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: YT_SCOPE,
          include_granted_scopes: true,
          hint: opts.hint,
          callback: (resp: any) => {
            if (resp.error) {
              reject(new Error(resp.error_description || resp.error));
              return;
            }
            if (!window.google.accounts.oauth2.hasGrantedAllScopes(resp, YT_SCOPE)) {
              reject(new Error("YouTube 계정 관리 권한을 허용해야 플레이리스트를 관리할 수 있습니다."));
              return;
            }
            const token: StoredToken = {
              accessToken: resp.access_token,
              expiresAt: Date.now() + (Number(resp.expires_in) - 60) * 1000,
            };
            saveToken(token);
            resolve(token);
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
        client.requestAccessToken({ prompt: opts.prompt ?? "" });
      })
      .catch(reject);
  });
}

export function saveToken(t: StoredToken) {
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify(t));
}

export function loadToken(): StoredToken | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as StoredToken;
    if (t.expiresAt > Date.now()) return t;
  } catch {}
  return null;
}

export function clearToken() {
  const t = loadToken();
  sessionStorage.removeItem(TOKEN_KEY);
  if (t && window.google?.accounts?.oauth2) {
    try {
      window.google.accounts.oauth2.revoke(t.accessToken, () => {});
    } catch {}
  }
}
