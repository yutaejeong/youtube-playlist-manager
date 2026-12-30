"use client";

import { Dismiss20Regular, TabAdd20Regular, TabDesktopMultiple20Regular, WindowNew20Regular } from "@fluentui/react-icons";
import { useStore } from "jotai";
import { useContextMenu } from "@/hooks/ui";
import { say } from "@/lib/keys";
import { uid } from "@/lib/format";
import { newTab, type TabState } from "@/store/atoms";
import { detachTab } from "../shell/drag";
import { useWin } from "../shell/windowFrame";
import { useLocLabel } from "../shell/winMeta";
import { useExplorer } from "./model";

export function TabLabel({ t }: { t: TabState }) {
  const { title, icon } = useLocLabel(t.history[t.index]);
  return (
    <>
      {icon}
      <span className="truncate">{title}</span>
    </>
  );
}

export function useTabs() {
  const m = useExplorer();
  const win = useWin();
  const store = useStore();
  const menu = useContextMenu();

  const closeTab = (id: string) => {
    if (m.tabs.length === 1) {
      win.close();
      return;
    }
    const idx = m.tabs.findIndex((t) => t.id === id);
    const next = m.tabs.filter((t) => t.id !== id);
    m.setTabs(next);
    if (id === m.activeId) m.setActiveId(next[Math.max(0, idx - 1)].id);
  };

  const addTab = (after?: string) => {
    const t = newTab();
    m.setTabs((l) => {
      const i = after ? l.findIndex((x) => x.id === after) : -1;
      return i < 0 ? [...l, t] : [...l.slice(0, i + 1), t, ...l.slice(i + 1)];
    });
    m.setActiveId(t.id);
  };

  const tabMenu = (e: React.MouseEvent, t: TabState) => {
    e.preventDefault();
    const idx = m.tabs.findIndex((x) => x.id === t.id);
    menu.open(e, [
      { label: say("새 탭", "새로운 탭"), icon: <TabAdd20Regular />, shortcut: say("Ctrl+T", ""), onClick: () => addTab(t.id) },
      {
        label: "탭 복제",
        icon: <TabDesktopMultiple20Regular />,
        onClick: () => {
          const copy = { ...t, id: uid(), sel: [], anchor: null, focus: null, renaming: null };
          m.setTabs((l) => [...l.slice(0, idx + 1), copy, ...l.slice(idx + 1)]);
          m.setActiveId(copy.id);
        },
      },
      {
        label: say("새 창으로 이동", "탭을 새로운 윈도우로 이동"),
        icon: <WindowNew20Regular />,
        disabled: m.tabs.length < 2,
        onClick: () => detachTab(store, m.winId, t.id),
      },
      { divider: true },
      { label: "탭 닫기", icon: <Dismiss20Regular />, shortcut: say("Ctrl+W", ""), onClick: () => closeTab(t.id) },
      {
        label: "다른 탭 닫기",
        disabled: m.tabs.length < 2,
        onClick: () => {
          m.setTabs([t]);
          m.setActiveId(t.id);
        },
      },
      {
        label: "오른쪽 탭 닫기",
        disabled: idx === m.tabs.length - 1,
        onClick: () => {
          const keep = m.tabs.slice(0, idx + 1);
          m.setTabs(keep);
          if (!keep.some((x) => x.id === m.activeId)) m.setActiveId(t.id);
        },
      },
    ]);
  };

  return { closeTab, addTab, tabMenu };
}
