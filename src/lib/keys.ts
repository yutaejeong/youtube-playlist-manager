import { currentOS } from "./platform";

/** Windows와 macOS는 명령을 함께 쓰고, 조합키와 용어만 다르다 */
export const isMac = () => typeof document !== "undefined" && currentOS() === "macos";

export const say = (windows: string, mac: string) => (isMac() ? mac : windows);

type Mods = { ctrlKey: boolean; metaKey?: boolean; altKey?: boolean };

/** 하나씩 더 고르기: Ctrl+클릭 / ⌘+클릭 */
export const addKey = (e: Mods) => (isMac() ? !!e.metaKey : e.ctrlKey || !!e.metaKey);

/** 끌어 놓을 때 이동 대신 복사: Ctrl / ⌥ */
export const copyKey = (e: Mods) => (isMac() ? !!e.altKey : e.ctrlKey || !!e.metaKey);

/** macOS에서는 Control+클릭이 보조 클릭이다 */
export const isSecondaryClick = (e: Mods & { button: number }) => e.button === 2 || (isMac() && e.button === 0 && e.ctrlKey);
