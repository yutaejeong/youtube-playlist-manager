"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useAtom, useSetAtom, useStore } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";
import { login, logout } from "@/lib/auth";
import { getBackend, setAuthErrorHandler } from "@/lib/backend";
import { friendlyError } from "@/lib/backend/types";
import {
  authExpiredAtom,
  clipboardAtom,
  lastModeAtom,
  playerAtom,
  sessionAtom,
  undoStackAtom,
  type Mode,
} from "@/store/atoms";
import { pushToast } from "./ui";

/** 홈 화면 바로 가기(manifest shortcuts): /?open=library */
export type OpenTarget = "home" | "library" | "recycle";

/**
 * 로그인 상태 관리. 화면 디자인과 상관없는 부분이라 Windows·Android·iOS가 함께 쓴다.
 * onEnter: 로그인 직후 각 디자인이 자기 화면 상태를 맞추는 곳
 */
export function useSession({
  onEnter,
  signOutHint,
}: {
  onEnter?: (open: OpenTarget | null) => void;
  signOutHint: string;
}) {
  const store = useStore();
  const qc = useQueryClient();
  const [session, setSession] = useAtom(sessionAtom);
  const [lastMode, setLastMode] = useAtom(lastModeAtom);
  const setExpired = useSetAtom(authExpiredAtom);
  const [booting, setBooting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cb = useRef({ onEnter, signOutHint });
  cb.current = { onEnter, signOutHint };

  const enter = useCallback(
    async (mode: Mode) => {
      const me = await getBackend(mode).getMe();
      setSession({ mode, user: me });
      setLastMode(mode);
      const url = new URL(window.location.href);
      const open = url.searchParams.get("open");
      const target = open === "library" || open === "recycle" || open === "home" ? open : null;
      cb.current.onEnter?.(target);
      if (target) {
        url.searchParams.delete("open");
        window.history.replaceState(window.history.state, "", url);
      }
    },
    [setSession, setLastMode],
  );

  // 세션 복원
  useEffect(() => {
    (async () => {
      try {
        if (lastMode === "demo") await enter("demo");
        else if (lastMode === "google") await enter("google");
      } catch (e) {
        // 인터넷이 잠깐 끊긴 것일 수 있으므로 저장된 로그인은 지우지 않는다
        setError(friendlyError(e));
      } finally {
        setBooting(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 토큰 만료 → 다시 로그인
  useEffect(() => {
    let showing = false;
    setAuthErrorHandler(() => {
      if (showing || store.get(sessionAtom)?.mode !== "google") return;
      showing = true;
      setExpired(true);
      login()
        .then(() => {
          pushToast(store, { title: "다시 로그인했습니다", message: "작업을 다시 시도해 주세요.", kind: "success" });
          qc.invalidateQueries();
        })
        .catch(() => {
          pushToast(store, { title: "로그인이 만료되었습니다", message: cb.current.signOutHint, kind: "error" }, 10000);
        })
        .finally(() => {
          showing = false;
          setExpired(false);
        });
    });
  }, [store, qc, setExpired]);

  const signIn = useCallback(
    async (mode: Mode) => {
      setBusy(true);
      setError(null);
      try {
        if (mode === "google") await login({ selectAccount: true });
        await enter(mode);
        return true;
      } catch (e) {
        setError(friendlyError(e));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [enter],
  );

  const signOut = useCallback(() => {
    if (store.get(sessionAtom)?.mode === "google") {
      logout().catch(() => {
        pushToast(
          store,
          { title: "로그아웃을 마치지 못했습니다", message: "인터넷 연결을 확인한 뒤 다시 로그인하고 로그아웃해 주세요.", kind: "error" },
          10000,
        );
      });
    }
    setLastMode(null);
    setSession(null);
    qc.clear();
    store.set(clipboardAtom, null);
    store.set(undoStackAtom, []);
    store.set(playerAtom, null);
    setError(null);
  }, [store, qc, setLastMode, setSession]);

  return { session, booting, busy, error, signIn, signOut };
}
