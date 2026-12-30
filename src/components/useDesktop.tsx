"use client";

import { useStore } from "jotai";
import { openDialog, pushToast } from "@/hooks/ui";
import { useSession } from "@/hooks/useSession";
import { MAIN_EXPLORER, defaultWindows, explorerTabsAtom, newTab, windowsAtom } from "@/store/atoms";
import { ConfirmDialog } from "./shell/Dialog";
import { navigateExplorer, reconcileWindows } from "./shell/nav";

/** 데스크톱 화면(Windows·macOS)이 함께 쓰는 로그인 흐름 */
export function useDesktop(signOutHint: string) {
  const store = useStore();
  const { session, booting, busy, error, signIn, signOut } = useSession({
    signOutHint,
    onEnter: (open) => {
      reconcileWindows(store);
      if (open) navigateExplorer(store, { kind: open });
    },
  });

  const signInGoogle = () => signIn("google");

  const signInDemo = async () => {
    if (await signIn("demo"))
      pushToast(store, {
        title: "데모 모드로 시작했습니다",
        message: "가상의 플레이리스트로 모든 기능을 자유롭게 시험해 보세요. 변경 사항은 이 브라우저에만 저장됩니다.",
        kind: "info",
      }, 8000);
  };

  const doSignOut = async () => {
    const r = await openDialog<{ ok: boolean; checked: boolean }>(store, (close) => (
      <ConfirmDialog
        title="로그아웃"
        message={
          session?.mode === "demo"
            ? "데모 모드를 종료할까요? 데모 데이터는 이 브라우저에 남아 있습니다."
            : "로그아웃할까요? 이 탭의 액세스 토큰이 폐기됩니다."
        }
        okLabel="로그아웃"
        close={close}
      />
    ));
    if (!r?.ok) return;
    signOut();
    const t = newTab();
    store.set(explorerTabsAtom, { [MAIN_EXPLORER]: { tabs: [t], activeId: t.id } });
    store.set(windowsAtom, defaultWindows);
  };

  return { session, booting, busy, error, signInGoogle, signInDemo, doSignOut };
}
