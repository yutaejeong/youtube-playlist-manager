"use client";

import { useAtomValue } from "jotai";
import { NativeUI, type Design } from "os-native-ui";
import type { ReactNode } from "react";
import { settingsAtom } from "@/store/atoms";

/**
 * os-native-ui의 공급자. 기기는 lib/platform.ts가 이미 갈랐으므로 디자인을 정해서 준다("auto"를 쓰지 않는다).
 * CSS는 각 Root가 base.css와 자기 디자인 하나만 가져온다. styles.css를 쓰면 세 디자인을 모두 내려받게 된다.
 * 앱 고유의 색은 각자의 CSS에서 .nui-scope의 토큰으로 정한다.
 */
export function Native({ design, accent, accentDark, onAccent, children }: { design: Design; accent: string; accentDark: string; onAccent?: string; children: ReactNode }) {
  const { theme } = useAtomValue(settingsAtom);
  return (
    <NativeUI design={design} scheme={theme} accent={accent} accentDark={accentDark} onAccent={onAccent} onAccentDark={onAccent}>
      {children}
    </NativeUI>
  );
}
