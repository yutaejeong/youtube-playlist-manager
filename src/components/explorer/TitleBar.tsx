"use client";

import { Add16Regular, Dismiss12Regular } from "@fluentui/react-icons";
import { useAtomValue, useStore } from "jotai";
import { draggingTabAtom } from "@/store/atoms";
import { startTabDrag } from "../shell/drag";
import { WindowControls, useWin } from "../shell/Window";
import { useExplorer } from "./model";
import { TabLabel, useTabs } from "./tabs";

export function TitleBar() {
  const m = useExplorer();
  const win = useWin();
  const store = useStore();
  const { closeTab, addTab, tabMenu } = useTabs();
  const draggingTab = useAtomValue(draggingTabAtom);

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
