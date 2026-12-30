"use client";

import { atom, useAtomValue, useStore } from "jotai";
import { useEffect } from "react";
import { currentOS } from "@/lib/platform";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const promptAtom = atom<BeforeInstallPromptEvent | null>(null);
const installedAtom = atom(false);

let early: BeforeInstallPromptEvent | null = null;
if (typeof window !== "undefined") {
  // React가 뜨기 전에 오는 이벤트도 놓치지 않게
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    early = e as BeforeInstallPromptEvent;
  });
}

export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);

/** 서비스 워커 등록 + 설치 프롬프트 보관. App에서 한 번 호출 */
export function usePwaSetup() {
  const store = useStore();
  useEffect(() => {
    if (early) store.set(promptAtom, early);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      store.set(promptAtom, e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      store.set(promptAtom, null);
      store.set(installedAtom, true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => {
          // 첫 방문 때 받은 이 기기용 번들은 서비스 워커가 못 봤으므로, 오프라인 실행을 위해 목록을 넘겨준다
          const urls = performance
            .getEntriesByType("resource")
            .map((r) => r.name)
            .filter((u) => u.startsWith(window.location.origin + "/_next/static/") || u.includes("/fonts/"));
          reg.active?.postMessage({ type: "cache", urls });
        })
        .catch(() => {});
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [store]);
}

/** 앱 설치: 크롬/엣지는 브라우저 설치 창, iOS 사파리는 안내가 필요 */
export function useInstall() {
  const prompt = useAtomValue(promptAtom);
  const installed = useAtomValue(installedAtom);
  const store = useStore();
  const standalone = isStandalone();
  const ios = currentOS() === "ios";
  // 맥의 Safari는 설치 창을 띄울 수 없어, 메뉴에서 직접 추가하는 방법을 안내한다
  const mac = currentOS() === "macos" && !standalone && !prompt && /Safari\//.test(navigator.userAgent) && !/Chrom|Edg|Firefox/.test(navigator.userAgent);
  return {
    available: !standalone && !installed && (!!prompt || ios),
    ios: ios && !prompt,
    mac,
    install: async () => {
      if (!prompt) return false;
      await prompt.prompt();
      const r = await prompt.userChoice.catch(() => null);
      store.set(promptAtom, null);
      return r?.outcome === "accepted";
    },
  };
}
