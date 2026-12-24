"use client";

import { useStore } from "jotai";
import { useEffect, useRef, useState } from "react";
import { useDialog } from "@/hooks/ui";
import { resetDemoBackend } from "@/lib/backend";
import { resetDemoData } from "@/lib/backend/demo";
import { useQueryClient } from "@tanstack/react-query";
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
import { SettingsDialog, ShortcutsDialog } from "./dialogs";
import { HomeView } from "./HomeView";
import { ExplorerProvider, entryTitle, useExplorer, useExplorerModel } from "./model";
import { NavPane } from "./NavPane";
import { StatusBar } from "./StatusBar";
import { TitleBar } from "./TitleBar";

function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
}

function ExplorerInner() {
  const m = useExplorer();
  const cmd = useCommands();
  const dialog = useDialog();
  const store = useStore();
  const qc = useQueryClient();
  const small = useIsSmall();
  const addr = useRef<AddressBarHandle>(null);
  const root = useRef<HTMLDivElement>(null);
  const [navW, setNavW] = useState(232);
  const [detailsW, setDetailsW] = useState(300);
  const showNav = m.settings.showNav && !small;
  const showDetails = m.settings.showDetails && !small;

  const openSettings = () =>
    dialog((close) => (
      <SettingsDialog
        close={() => close()}
        mode={m.mode}
        onResetDemo={() => {
          resetDemoData();
          resetDemoBackend();
          qc.clear();
          close();
          window.location.reload();
        }}
      />
    ));

  // 최신 값을 키보드 핸들러에서 쓰기 위한 ref
  const latest = useRef({ m, cmd });
  latest.current = { m, cmd };
  const typeahead = useRef({ buf: "", t: 0 });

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
        const key = m.tab.focus ?? m.tab.sel[0];
        const el = key ? (root.current?.querySelector(`[data-content-view] [data-key="${CSS.escape(key)}"]`) as HTMLElement | null) : null;
        const r = el?.getBoundingClientRect() ?? root.current!.querySelector("[data-content-view]")!.getBoundingClientRect();
        cmd.showContextMenu({ clientX: r.left + 40, clientY: r.top + (el ? r.height / 2 : 40) }, m.selected.find((x) => x.key === key) ?? null);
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
      const nav = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"];
      if (nav.includes(k) && m.entries.length) {
        e.preventDefault();
        const keys = m.entries.map((x) => x.key);
        const curKey = m.tab.focus ?? m.tab.sel[m.tab.sel.length - 1];
        let cur = curKey ? keys.indexOf(curKey) : -1;
        let next = cur;
        const grid = m.settings.viewMode !== "details" && m.loc.kind !== "home";
        if (cur < 0) next = 0;
        else if (k === "Home") next = 0;
        else if (k === "End") next = keys.length - 1;
        else if (k === "PageUp") next = Math.max(0, cur - 10);
        else if (k === "PageDown") next = Math.min(keys.length - 1, cur + 10);
        else if (!grid && (k === "ArrowUp" || k === "ArrowLeft")) next = Math.max(0, cur - 1);
        else if (!grid && (k === "ArrowDown" || k === "ArrowRight")) next = Math.min(keys.length - 1, cur + 1);
        else if (k === "ArrowLeft") next = Math.max(0, cur - 1);
        else if (k === "ArrowRight") next = Math.min(keys.length - 1, cur + 1);
        else {
          const el = (key: string) =>
            root.current?.querySelector(`[data-content-view] [data-key="${CSS.escape(key)}"]`) as HTMLElement | null;
          const r0 = el(keys[cur])?.getBoundingClientRect();
          if (r0) {
            let best = -1;
            let bestScore = Infinity;
            keys.forEach((kk, i) => {
              const r = el(kk)?.getBoundingClientRect();
              if (!r) return;
              const dy = k === "ArrowDown" ? r.top - r0.top : r0.top - r.top;
              if (dy < 5) return;
              const score = dy * 1000 + Math.abs(r.left - r0.left);
              if (score < bestScore) {
                bestScore = score;
                best = i;
              }
            });
            if (best >= 0) next = best;
          }
        }
        cur = Math.max(0, cur);
        const nk = keys[next];
        if (e.shiftKey) {
          const a = m.tab.anchor ? keys.indexOf(m.tab.anchor) : cur;
          const [lo, hi] = a < next ? [a, next] : [next, a];
          m.setSelection(keys.slice(lo, hi + 1), m.tab.anchor ?? keys[cur], nk);
        } else if (ctrl) {
          m.setTab({ focus: nk });
        } else {
          m.setSelection([nk], nk, nk);
        }
        return;
      }
      if (k === " " && ctrl) {
        e.preventDefault();
        const f = m.tab.focus;
        if (f) m.setSelection(m.selSet.has(f) ? m.tab.sel.filter((x) => x !== f) : [...m.tab.sel, f], f, f);
        return;
      }

      // 이름으로 바로 가기 (type-ahead)
      if (k.length === 1 && !ctrl && !e.altKey && m.entries.length) {
        const now = Date.now();
        const ta = typeahead.current;
        ta.buf = now - ta.t > 900 ? k.toLowerCase() : ta.buf + k.toLowerCase();
        ta.t = now;
        const keys = m.entries;
        const cur = Math.max(0, keys.findIndex((x) => x.key === m.tab.focus));
        const order = [...keys.slice(ta.buf.length > 1 ? cur : cur + 1), ...keys.slice(0, cur + 1)];
        const hit = order.find((x) => entryTitle(x).toLowerCase().startsWith(ta.buf));
        if (hit) m.setSelection([hit.key], hit.key, hit.key);
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      if (store.get(focusedWinAtom) !== latest.current.m.winId) return;
      if (store.get(dialogsAtom).length || store.get(progressAtom)) return;
      if (isTyping(e.target)) return;
      e.preventDefault();
      latest.current.cmd.paste(undefined, e.clipboardData?.getData("text") ?? "");
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("paste", onPaste);
    };
  }, [store, dialog]);

  const startSplit = (which: "nav" | "details") => (e: React.PointerEvent) => {
    e.preventDefault();
    const sx = e.clientX;
    const w0 = which === "nav" ? navW : detailsW;
    const move = (ev: PointerEvent) => {
      const d = ev.clientX - sx;
      if (which === "nav") setNavW(Math.max(160, Math.min(420, w0 + d)));
      else setDetailsW(Math.max(240, Math.min(560, w0 - d)));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const homeView = m.loc.kind === "home" && !m.globalSearch;

  return (
    <div ref={root} className="flex h-full min-h-0 flex-col">
      <TitleBar />
      <AddressBar ref={addr} />
      <CommandBar cmd={cmd} openSettings={openSettings} />
      <div className="flex min-h-0 flex-1" style={{ background: "var(--surface)" }}>
        {showNav && (
          <>
            <div className="h-full shrink-0" style={{ width: navW, background: "var(--surface)" }}>
              <NavPane cmd={cmd} />
            </div>
            <div className="w-[5px] shrink-0 cursor-col-resize border-l border-[var(--stroke)] hover:border-[var(--stroke-2)]" onPointerDown={startSplit("nav")} />
          </>
        )}
        <div className="min-w-0 flex-1">{homeView ? <HomeView cmd={cmd} /> : <ContentView cmd={cmd} />}</div>
        {showDetails && (
          <>
            <div className="w-[5px] shrink-0 cursor-col-resize border-r border-[var(--stroke)] hover:border-[var(--stroke-2)]" onPointerDown={startSplit("details")} />
            <div className="h-full shrink-0" style={{ width: detailsW }}>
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
