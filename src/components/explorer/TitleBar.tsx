"use client";

import {
  Add16Regular,
  Dismiss12Regular,
  Dismiss20Regular,
  TabAdd20Regular,
  TabDesktopMultiple20Regular,
  WindowNew20Regular,
} from "@fluentui/react-icons";
import { useAtomValue, useStore } from "jotai";
import { useContextMenu } from "@/hooks/ui";
import { uid } from "@/lib/format";
import { draggingTabAtom, newTab, type TabState } from "@/store/atoms";
import { detachTab, startTabDrag } from "../shell/drag";
import { WindowControls, useWin } from "../shell/Window";
import { useLocLabel } from "../shell/winMeta";
import { useExplorer } from "./model";

function TabLabel({ t }: { t: TabState }) {
  const { title, icon } = useLocLabel(t.history[t.index]);
  return (
    <>
      {icon}
      <span className="truncate">{title}</span>
    </>
  );
}

export function TitleBar() {
  const m = useExplorer();
  const win = useWin();
  const store = useStore();
  const menu = useContextMenu();
  const draggingTab = useAtomValue(draggingTabAtom);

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
      { label: "새 탭", icon: <TabAdd20Regular />, shortcut: "Ctrl+T", onClick: () => addTab(t.id) },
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
        label: "새 창으로 이동",
        icon: <WindowNew20Regular />,
        disabled: m.tabs.length < 2,
        onClick: () => detachTab(store, m.winId, t.id),
      },
      { divider: true },
      { label: "탭 닫기", icon: <Dismiss20Regular />, shortcut: "Ctrl+W", onClick: () => closeTab(t.id) },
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

  return (
    <div
      className="flex h-10 shrink-0 touch-none items-end pl-2"
      onPointerDown={win.startDrag}
      onDoubleClick={(e) => {
        if (!(e.target as HTMLElement).closest("button, [role=tab]")) win.toggleMax();
      }}
    >
      <div className="flex min-w-0 flex-1 items-end gap-0.5 pt-2" role="tablist" data-tabstrip={m.winId}>
        {m.tabs.map((t) => {
          const active = t.id === m.activeId;
          const dragging = draggingTab === t.id;
          return (
            <div
              key={t.id}
              role="tab"
              aria-selected={active}
              data-tab-id={t.id}
              data-no-drag
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest("button")) return;
                m.setActiveId(t.id);
                startTabDrag(store, m.winId, t.id, e);
              }}
              onAuxClick={(e) => e.button === 1 && closeTab(t.id)}
              onContextMenu={(e) => tabMenu(e, t)}
              className={`group relative flex h-8 min-w-[60px] max-w-[240px] flex-1 cursor-default items-center gap-2 rounded-t-[8px] pl-3 pr-1 text-[12px] ${
                active ? "bg-[var(--tab-active)]" : "hover:bg-[var(--hover)]"
              } ${dragging ? "z-10" : ""}`}
              style={
                active
                  ? { boxShadow: dragging ? "0 0 0 1px var(--stroke-soft), 0 4px 14px rgba(0,0,0,.18)" : "0 0 0 1px var(--stroke-soft)" }
                  : undefined
              }
            >
              <TabLabel t={t} />
              <span className="flex-1" />
              <button
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] opacity-70 hover:bg-[var(--hover)] hover:opacity-100"
                aria-label="탭 닫기"
                title="탭 닫기 (Ctrl+W)"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => closeTab(t.id)}
              >
                <Dismiss12Regular />
              </button>
              {!active && <span className="absolute right-0 top-2 h-4 w-px bg-[var(--stroke-2)] group-hover:hidden" />}
            </div>
          );
        })}
        <button
          className="mb-1 ml-1 flex h-7 w-8 shrink-0 items-center justify-center rounded-[4px] hover:bg-[var(--hover)]"
          aria-label="새 탭"
          title="새 탭 (Ctrl+T)"
          onClick={() => addTab()}
        >
          <Add16Regular />
        </button>
        <div className="h-full min-w-[40px] flex-1" />
      </div>
      <div className="h-10 self-start">
        <WindowControls />
      </div>
    </div>
  );
}
