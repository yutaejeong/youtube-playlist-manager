"use client";

import { atom, useAtomValue, useStore } from "jotai";
import { useEffect } from "react";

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

export const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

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
      navigator.serviceWorker.register("/sw.js").catch(() => {});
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
  const ios = isIOS();
  return {
    available: !standalone && !installed && (!!prompt || ios),
    ios: ios && !prompt,
    install: async () => {
      if (!prompt) return false;
      await prompt.prompt();
      const r = await prompt.userChoice.catch(() => null);
      store.set(promptAtom, null);
      return r?.outcome === "accepted";
    },
  };
}
