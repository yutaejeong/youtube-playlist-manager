"use client";

import { useStore } from "jotai";
import { useEffect, useRef } from "react";
import { useDialog } from "@/hooks/ui";
import {
  dialogsAtom,
  focusedWinAtom,
  menuAtom,
  newTab,
  progressAtom,
  type MenuItem,
  type WinId,
} from "@/store/atoms";
import { openExplorerWindow } from "../shell/nav";
import { useIsSmall } from "../shell/Window";
import { AddressBar, type AddressBarHandle } from "./AddressBar";
import { CommandBar } from "./CommandBar";
import { useCommands } from "./commands";
import { ContentView } from "./ContentView";
import { DetailsPane } from "./DetailsPane";
import { ShortcutsDialog } from "./dialogs";
import { HomeView } from "./HomeView";
import { isTyping, moveFocus, openMenuAtFocus, usePasteLinks, useSplit, useTypeAhead } from "./keyboard";
import { ExplorerProvider, useExplorer, useExplorerModel } from "./model";
import { NavPane } from "./NavPane";
import { StatusBar } from "./StatusBar";
import { useOpenSettings } from "./useOpenSettings";
import { TitleBar } from "./TitleBar";

function ExplorerInner() {
  const m = useExplorer();
  const cmd = useCommands();
  const dialog = useDialog();
  const store = useStore();
  const small = useIsSmall();
  const addr = useRef<AddressBarHandle>(null);
  const root = useRef<HTMLDivElement>(null);
  const showNav = m.settings.showNav && !small;
  const showDetails = m.settings.showDetails && !small;

  const openSettings = useOpenSettings();

  // 최신 값을 키보드 핸들러에서 쓰기 위한 ref
  const latest = useRef({ m, cmd });
  latest.current = { m, cmd };
  const typeAhead = useTypeAhead();
  usePasteLinks(latest);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (store.get(focusedWinAtom) !== latest.current.m.winId) return;
      if (store.get(dialogsAtom).length || store.get(menuAtom) || store.get(progressAtom)) return;
      const { m, cmd } = latest.current;
      const ctrl = e.ctrlKey || e.metaKey;
      const k = e.key;
      const typing = isTyping(e.target);

      // 입력 중에도 동작하는 키
      if ((ctrl && k.toLowerCase() === "l") || (e.altKey && k.toLowerCase() === "d")) {
        e.preventDefault();
        addr.current?.focusAddress();
        return;
      }
      if ((ctrl && k.toLowerCase() === "f") || k === "F3") {
        e.preventDefault();
        addr.current?.focusSearch();
        return;
      }
      if (k === "F5" || (ctrl && k.toLowerCase() === "r")) {
        e.preventDefault();
        m.refresh();
        return;
      }
      if (ctrl && k.toLowerCase() === "t") {
        e.preventDefault();
        const t = newTab();
        m.setTabs((l) => [...l, t]);
        m.setActiveId(t.id);
        return;
      }
      if (ctrl && k.toLowerCase() === "w") {
        e.preventDefault();
        if (m.tabs.length > 1) {
          const idx = m.tabs.findIndex((t) => t.id === m.activeId);
          const next = m.tabs.filter((t) => t.id !== m.activeId);
          m.setTabs(next);
          m.setActiveId(next[Math.max(0, idx - 1)].id);
        }
        return;
      }
      if (ctrl && !e.shiftKey && k.toLowerCase() === "n") {
        // 새 창 (현재 위치로)
        e.preventDefault();
        openExplorerWindow(store, [newTab(m.loc)]);
        return;
      }
      if (ctrl && k === "Tab") {
        e.preventDefault();
        const idx = m.tabs.findIndex((t) => t.id === m.activeId);
        const n = m.tabs[(idx + (e.shiftKey ? -1 : 1) + m.tabs.length) % m.tabs.length];
        m.setActiveId(n.id);
        return;
      }
      if (typing) return;

      if (e.altKey && k === "ArrowLeft") return void (e.preventDefault(), m.back());
      if (e.altKey && k === "ArrowRight") return void (e.preventDefault(), m.forward());
      if (e.altKey && k === "ArrowUp") return void (e.preventDefault(), m.up());
      if (k === "Backspace") return void (e.preventDefault(), m.back());
      if (e.altKey && k === "Enter") return void (e.preventDefault(), cmd.properties());
      if (e.altKey && e.shiftKey && k.toLowerCase() === "p")
        return void (e.preventDefault(), m.setSettings({ showDetails: !m.settings.showDetails }));
      if (e.altKey && k.toLowerCase() === "p")
        return void (e.preventDefault(), m.setSettings({ showPreview: !m.settings.showPreview, showDetails: true }));

      if (ctrl && e.shiftKey && k.toLowerCase() === "n") return void (e.preventDefault(), cmd.newPlaylist());
      if (ctrl && e.shiftKey) {
        const map: Record<string, "large" | "medium" | "details" | "tiles"> = { "2": "large", "3": "medium", "6": "details", "7": "tiles", "@": "large", "#": "medium", "^": "details", "&": "tiles" };
        const v = map[k] ?? map[e.code?.replace("Digit", "")];
        if (v) return void (e.preventDefault(), m.setSettings({ viewMode: v }));
      }
      if (ctrl && k.toLowerCase() === "a") return void (e.preventDefault(), cmd.selectAll());
      if (ctrl && k.toLowerCase() === "c") return void (e.preventDefault(), cmd.copy());
      if (ctrl && k.toLowerCase() === "x") return void (e.preventDefault(), cmd.cut());
      // Ctrl+V는 아래 paste 이벤트에서 처리 (클립보드 권한 팝업 없이 텍스트를 받기 위해)
      if (ctrl && k.toLowerCase() === "z") return void (e.preventDefault(), cmd.undo());
      if (k === "Delete") return void (e.preventDefault(), cmd.remove(e.shiftKey));
      if (k === "F2") return void (e.preventDefault(), cmd.rename());
      if (k === "F1") return void (e.preventDefault(), dialog((close) => <ShortcutsDialog close={() => close()} />));
      if (k === "Escape") {
        if (m.tab.renaming) m.setTab({ renaming: null });
        else m.setSelection([], null, null);
        return;
      }
      if ((e.shiftKey && k === "F10") || k === "ContextMenu") {
        e.preventDefault();
        openMenuAtFocus(root.current!, m, cmd);
        return;
      }
      if (k === "Enter") {
        e.preventDefault();
        if (m.selected.length) {
          if (m.selected[0].kind === "bin") cmd.restoreSelected();
          else cmd.open(m.selected[0], { newTab: ctrl });
        }
        return;
      }

      // 화살표 이동
      if (moveFocus(e, m, root.current!, ctrl)) return;
      if (k === " " && ctrl) {
        e.preventDefault();
        const f = m.tab.focus;
        if (f) m.setSelection(m.selSet.has(f) ? m.tab.sel.filter((x) => x !== f) : [...m.tab.sel, f], f, f);
        return;
      }

      // 이름으로 바로 가기 (type-ahead)
      if (!ctrl && !e.altKey) typeAhead(k, m);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [store, dialog, typeAhead]);

  const nav = useSplit(232, 160, 420);
  const details = useSplit(300, 240, 560, true);

  const homeView = m.loc.kind === "home" && !m.globalSearch;

  return (
    <div ref={root} className="flex h-full min-h-0 flex-col">
      <TitleBar />
      <AddressBar ref={addr} />
      <CommandBar cmd={cmd} openSettings={openSettings} />
      <div className="flex min-h-0 flex-1" style={{ background: "var(--surface)" }}>
        {showNav && (
          <>
            <div className="h-full shrink-0" style={{ width: nav.width, background: "var(--surface)" }}>
              <NavPane cmd={cmd} />
            </div>
            <div className="w-[5px] shrink-0 cursor-col-resize border-l border-[var(--stroke)] hover:border-[var(--stroke-2)]" onPointerDown={nav.start} />
          </>
        )}
        <div className="min-w-0 flex-1">{homeView ? <HomeView cmd={cmd} /> : <ContentView cmd={cmd} />}</div>
        {showDetails && (
          <>
            <div className="w-[5px] shrink-0 cursor-col-resize border-r border-[var(--stroke)] hover:border-[var(--stroke-2)]" onPointerDown={details.start} />
            <div className="h-full shrink-0" style={{ width: details.width }}>
              <DetailsPane cmd={cmd} />
            </div>
          </>
        )}
      </div>
      <div className="h-px shrink-0 bg-[var(--stroke)]" />
      <StatusBar />
    </div>
  );
}

export function Explorer({ winId }: { winId: WinId }) {
  const model = useExplorerModel(winId);
  return (
    <ExplorerProvider value={model}>
      <ExplorerInner />
    </ExplorerProvider>
  );
}

export type { MenuItem };
