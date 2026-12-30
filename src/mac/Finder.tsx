"use client";

import { useAtom, useAtomValue, useStore } from "jotai";
import { SearchField } from "os-native-ui";
import { useEffect, useRef, useState } from "react";
import { useGoTo } from "@/components/explorer/AddressBar";
import { SORT_LABELS, useCommands } from "@/components/explorer/commands";
import { ContentView } from "@/components/explorer/ContentView";
import { DetailsPane } from "@/components/explorer/DetailsPane";
import { ShortcutsDialog } from "@/components/explorer/dialogs";
import { HomeView } from "@/components/explorer/HomeView";
import { isTyping, moveFocus, openMenuAtFocus, usePasteLinks, useSplit, useTypeAhead } from "@/components/explorer/keyboard";
import { useMenus } from "@/components/explorer/menus";
import { ExplorerProvider, entryTitle, useExplorer, useExplorerModel } from "@/components/explorer/model";
import { TabLabel, useTabs } from "@/components/explorer/tabs";
import { PromptDialog } from "@/components/shell/Dialog";
import { detachTab, startTabDrag } from "@/components/shell/drag";
import { navigateExplorer, openExplorerWindow, showWindow } from "@/components/shell/nav";
import { useIsSmall, useWin } from "@/components/shell/windowFrame";
import { isStandalone } from "@/hooks/install";
import { useContextMenu, useDialog } from "@/hooks/ui";
import { formatNumber, formatTotalDuration } from "@/lib/format";
import type { ViewMode } from "@/lib/types";
import { dialogsAtom, draggingTabAtom, focusedWinAtom, menuAtom, newTab, progressAtom, windowsAtom, type MenuItem, type WinId } from "@/store/atoms";
import { Icon, Line } from "./icons";
import { Lights } from "./MacWindow";
import { QuickLook } from "./QuickLook";
import { SHORTCUTS } from "./shortcuts";
import { Sidebar } from "./Sidebar";
import { finders, macViewAtom, mergeWindows, minimize, openSettings, quickLookAtom, spotlightAtom, tile, type MenuGroup } from "./state";

const VIEWS: { v: ViewMode; label: string }[] = [
  { v: "large", label: "큰 아이콘" },
  { v: "medium", label: "작은 아이콘" },
  { v: "tiles", label: "타일" },
  { v: "details", label: "목록" },
];
const line: MenuItem = { divider: true };

/* ───────────── 화면 조각 ───────────── */

function Tabs() {
  const m = useExplorer();
  const store = useStore();
  const { closeTab, addTab, tabMenu } = useTabs();
  const dragging = useAtomValue(draggingTabAtom);
  return (
    <div className="mac-tabs">
      <div role="tablist" aria-label="탭" data-tabstrip={m.winId}>
        {m.tabs.map((t) => (
          <div
            key={t.id}
            role="tab"
            tabIndex={t.id === m.activeId ? 0 : -1}
            aria-selected={t.id === m.activeId}
            data-tab-id={t.id}
            data-dragging={dragging === t.id || undefined}
            data-no-drag
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest("button") || e.ctrlKey) return;
              m.setActiveId(t.id);
              startTabDrag(store, m.winId, t.id, e);
            }}
            onAuxClick={(e) => e.button === 1 && closeTab(t.id)}
            onContextMenu={(e) => tabMenu(e, t)}
            onKeyDown={(e) => {
              const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!d) return;
              e.stopPropagation();
              const next = m.tabs[(m.tabs.indexOf(t) + d + m.tabs.length) % m.tabs.length];
              m.setActiveId(next.id);
              e.currentTarget.parentElement?.querySelector<HTMLElement>(`[data-tab-id="${next.id}"]`)?.focus();
            }}
          >
            <button aria-label="탭 닫기" onClick={() => closeTab(t.id)}>
              <Icon n="close" size={9} />
            </button>
            <span className="tab-label">
              <TabLabel t={t} />
            </span>
          </div>
        ))}
      </div>
      <button className="tool-btn" aria-label="새로운 탭" title="새로운 탭" onClick={() => addTab()}>
        <Icon n="add" size={14} />
      </button>
    </div>
  );
}

function PathBar() {
  const m = useExplorer();
  const one = m.selected.length === 1 ? m.selected[0] : undefined;
  const steps: { label: string; icon: Parameters<typeof Icon>[0]["n"]; go?: () => void }[] = [];
  if (m.loc.kind === "home") steps.push({ label: "최근 항목", icon: "history" });
  if (m.loc.kind === "recycle") steps.push({ label: "휴지통", icon: "trash" });
  if (m.loc.kind === "library" || m.loc.kind === "playlist") steps.push({ label: "내 플레이리스트", icon: "library", go: () => m.navigate({ kind: "library" }) });
  if (m.loc.kind === "playlist") steps.push({ label: m.locTitle, icon: m.current?.special === "likes" ? "heart" : "folder", go: () => m.setSelection([], null, null) });
  if (one) steps.push({ label: entryTitle(one), icon: one.kind === "video" ? "play" : "folder" });
  return (
    <nav className="pathbar" aria-label="경로">
      {steps.map((s, i) => (
        <span key={i}>
          {i > 0 && <Icon n="chevron" size={9} />}
          <button disabled={!s.go} onClick={s.go}>
            <Icon n={s.icon} size={13} />
            {s.label}
          </button>
        </span>
      ))}
    </nav>
  );
}

function StatusLine() {
  const m = useExplorer();
  if (m.loc.kind === "home" && !m.globalSearch) return <div className="statusbar">플레이리스트 {formatNumber(m.playlists?.length ?? 0)}개</div>;
  const seconds = (m.selectedVideos.length ? m.selectedVideos : m.loc.kind === "playlist" ? (m.items ?? []) : []).reduce((s, v) => s + (v.durationSec ?? 0), 0);
  const count = m.selected.length ? `${formatNumber(m.entries.length)}개 중 ${formatNumber(m.selected.length)}개 선택됨` : `${formatNumber(m.entries.length)}개 항목`;
  return (
    <div className="statusbar" role="status">
      {count}
      {seconds > 0 && `, ${formatTotalDuration(seconds)}`}
    </div>
  );
}

/* ───────────── 윈도우 ───────────── */

function FinderInner() {
  const m = useExplorer();
  const win = useWin();
  const cmd = useCommands();
  const store = useStore();
  const dialog = useDialog();
  const popup = useContextMenu();
  const goTo = useGoTo();
  const small = useIsSmall();
  const { closeTab, addTab } = useTabs();
  const menus = useMenus(cmd, () => openSettings(store));
  const [view, setView] = useAtom(macViewAtom);
  const [quick, setQuick] = useAtom(quickLookAtom);
  const front = useAtomValue(focusedWinAtom) === m.winId;
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const side = useSplit(212, 170, 360);
  const pane = useSplit(280, 230, 520, true);
  const [searching, setSearching] = useState(false);
  const s = m.settings;
  const showSide = s.showNav && !small;
  const showPane = s.showDetails && !small;
  const inBin = m.loc.kind === "recycle";
  const one = m.selected.length === 1 ? m.selected[0] : undefined;
  const pl = m.selectedPlaylists[0];

  const goDialog = async () => {
    const t = await dialog<string>((close) => <PromptDialog title="폴더로 이동" label="플레이리스트의 URL, ID 또는 이름" okLabel="이동" close={close} />);
    if (t?.trim()) goTo(t.trim());
  };
  const shiftTab = (d: 1 | -1) => m.setActiveId(m.tabs[(m.tabs.findIndex((t) => t.id === m.activeId) + d + m.tabs.length) % m.tabs.length].id);
  const trash = () => (inBin ? cmd.restoreSelected() : cmd.remove(false));
  const focusSearch = () => {
    setSearching(true);
    setTimeout(() => search.current?.select());
  };
  const preview = () => setQuick((q) => !q && m.selected.length > 0);
  const setMode = (v: ViewMode) => m.setSettings({ viewMode: v });

  /* ── 메뉴 막대 ── */
  const buildMenus = (): MenuGroup[] => [
    {
      title: "파일",
      items: [
        { label: "새로운 윈도우", onClick: () => openExplorerWindow(store, [newTab(m.loc)]) },
        { label: "새로운 탭", onClick: () => addTab() },
        { label: "새로운 플레이리스트", shortcut: "⌥⌘N", onClick: () => cmd.newPlaylist() },
        { label: "URL로 동영상 추가…", disabled: m.loc.kind !== "playlist" || m.readOnly, onClick: cmd.addByUrl },
        line,
        { label: one?.kind === "video" ? "재생" : "열기", shortcut: "⌘O", disabled: !m.selected.length || inBin, onClick: () => cmd.open() },
        { label: "새로운 탭에서 열기", disabled: !pl, onClick: () => cmd.open(m.selected.find((e) => e.kind === "playlist"), { newTab: true }) },
        { label: "훑어보기", shortcut: "Space", disabled: !m.selected.length, onClick: preview },
        { label: "정보 가져오기", shortcut: "⌘I", disabled: inBin || (!m.selected.length && !m.current), onClick: () => cmd.properties() },
        { label: "이름 변경", shortcut: "↩", disabled: !menus.canRename, onClick: cmd.rename },
        { label: "복제", shortcut: "⌘D", disabled: !pl, onClick: () => cmd.ops.duplicatePlaylist(pl) },
        line,
        { label: "YouTube에서 열기", disabled: !m.selected.length || inBin, onClick: () => cmd.openInYouTube() },
        { label: "링크 복사", disabled: !menus.canShare || inBin, onClick: () => cmd.share() },
        { label: pl && cmd.myPins.includes(pl.id) ? "사이드바에서 제거" : "사이드바에 추가", disabled: !pl, onClick: () => cmd.togglePin(pl) },
        { label: "정리 도구", submenu: menus.toolsMenu, disabled: inBin || m.loc.kind === "home" },
        line,
        inBin
          ? { label: "되돌려 놓기", shortcut: "⌘⌫", disabled: !m.selectedBin.length, onClick: () => cmd.restoreSelected() }
          : { label: "휴지통으로 이동", shortcut: "⌘⌫", disabled: !menus.canRemove, onClick: () => cmd.remove(false) },
        { label: "즉시 삭제…", shortcut: "⌥⌘⌫", disabled: inBin ? !m.selectedBin.length : !menus.canRemove, onClick: () => cmd.remove(true) },
        line,
        { label: "탭 닫기", disabled: m.tabs.length < 2, onClick: () => closeTab(m.activeId) },
        { label: "윈도우 닫기", onClick: win.close },
      ],
    },
    {
      title: "편집",
      items: [
        { label: "실행 취소", shortcut: "⌘Z", onClick: () => cmd.undo() },
        line,
        { label: "오려두기", shortcut: "⌘X", disabled: !menus.canCut, onClick: cmd.cut },
        { label: "복사", shortcut: "⌘C", disabled: !menus.canCopy, onClick: cmd.copy },
        { label: "붙여넣기", shortcut: "⌘V", disabled: !cmd.canPaste, onClick: () => cmd.paste() },
        { label: "항목을 여기로 이동", shortcut: "⌥⌘V", disabled: !cmd.canPaste || cmd.clipboard?.kind !== "videos", onClick: () => cmd.paste(undefined, "", "cut") },
        line,
        { label: "위치로 이동…", disabled: !menus.canCut, onClick: cmd.moveTo },
        { label: "위치로 복사…", disabled: !menus.canCopy, onClick: cmd.copyTo },
        line,
        { label: "모두 선택", shortcut: "⌘A", onClick: cmd.selectAll },
        { label: "선택 해제", shortcut: "⌥⌘A", onClick: cmd.selectNone },
        { label: "선택 항목 반전", onClick: cmd.invert },
        line,
        { label: "찾기", shortcut: "⌘F", onClick: focusSearch },
      ],
    },
    {
      title: "보기",
      items: [
        ...VIEWS.map(({ v, label }, i) => ({ label, shortcut: `⌥⌘${i + 1}`, checked: s.viewMode === v, onClick: () => setMode(v) })),
        line,
        { label: "정렬", submenu: menus.sortMenu, disabled: m.loc.kind === "home" && !m.globalSearch },
        { label: "선택 확인란", checked: s.checkboxes, onClick: () => m.setSettings({ checkboxes: !s.checkboxes }) },
        line,
        { label: "탭 막대", checked: view.tabBar || m.tabs.length > 1, disabled: m.tabs.length > 1, onClick: () => setView({ ...view, tabBar: !view.tabBar }) },
        { label: "사이드바", checked: s.showNav, shortcut: "⌃⌘S", onClick: () => m.setSettings({ showNav: !s.showNav }) },
        { label: "미리보기", checked: s.showDetails, shortcut: "⇧⌘P", onClick: () => m.setSettings({ showDetails: !s.showDetails }) },
        { label: "미리보기에서 바로 재생", checked: s.showPreview, onClick: () => m.setSettings({ showPreview: !s.showPreview, showDetails: true }) },
        { label: "경로 막대", checked: view.pathBar, onClick: () => setView({ ...view, pathBar: !view.pathBar }) },
        { label: "상태 막대", checked: view.statusBar, onClick: () => setView({ ...view, statusBar: !view.statusBar }) },
        line,
        { label: "새로 고침", onClick: m.refresh },
      ],
    },
    {
      title: "이동",
      items: [
        { label: "뒤로", shortcut: "⌘[", disabled: !m.canBack, onClick: m.back },
        { label: "앞으로", shortcut: "⌘]", disabled: !m.canForward, onClick: m.forward },
        { label: "상위 폴더", shortcut: "⌘↑", disabled: m.loc.kind === "home", onClick: m.up },
        line,
        { label: "최근 항목", onClick: () => m.navigate({ kind: "home" }) },
        { label: "내 플레이리스트", onClick: () => m.navigate({ kind: "library" }) },
        ...(m.likesId ? [{ label: "좋아요 표시한 동영상", onClick: () => m.navigate({ kind: "playlist", id: m.likesId! }) }] : []),
        { label: "휴지통", onClick: () => m.navigate({ kind: "recycle" }) },
        line,
        { label: "플레이리스트", disabled: !m.playlists?.length, submenu: (m.playlists ?? []).map((p) => ({ label: p.title, onClick: () => m.navigate({ kind: "playlist", id: p.id }) })) },
        { label: "폴더로 이동…", shortcut: "⇧⌘G", onClick: goDialog },
      ],
    },
    { title: "윈도우", items: windowItems() },
  ];

  const windowItems = (): MenuItem[] => {
    const wins = store.get(windowsAtom);
    const open = Object.keys(wins).filter((id) => wins[id].open && finders.has(id));
    return [
      { label: "최소화", onClick: () => minimize(store, m.winId) },
      { label: win.maximized || win.snapped ? "원래 크기로" : "화면 채우기", onClick: win.toggleMax },
      { label: "왼쪽 절반에 놓기", onClick: () => tile(store, m.winId, "left") },
      { label: "오른쪽 절반에 놓기", onClick: () => tile(store, m.winId, "right") },
      line,
      { label: "이전 탭 보기", shortcut: isStandalone() ? "⇧⌘[" : undefined, disabled: m.tabs.length < 2, onClick: () => shiftTab(-1) },
      { label: "다음 탭 보기", shortcut: isStandalone() ? "⇧⌘]" : undefined, disabled: m.tabs.length < 2, onClick: () => shiftTab(1) },
      { label: "탭을 새로운 윈도우로 이동", disabled: m.tabs.length < 2, onClick: () => detachTab(store, m.winId, m.activeId) },
      { label: "모든 윈도우 통합", disabled: open.length < 2, onClick: () => mergeWindows(store, m.winId) },
      line,
      ...open.map((id) => ({ label: finderTitle.get(id) ?? "YouTube 탐색기", checked: id === m.winId, onClick: () => showWindow(store, id) })),
    ];
  };

  const handle = useRef({ cmd, menus: buildMenus });
  handle.current = { cmd, menus: buildMenus };
  useEffect(() => {
    finders.set(m.winId, {
      get cmd() {
        return handle.current.cmd;
      },
      menus: () => handle.current.menus(),
    });
    return () => void finders.delete(m.winId);
  }, [m.winId]);
  useEffect(() => void finderTitle.set(m.winId, m.locTitle), [m.winId, m.locTitle]);

  /* ── 키보드 ── */
  const latest = useRef({ m, cmd });
  latest.current = { m, cmd };
  usePasteLinks(latest);
  const typeAhead = useTypeAhead();
  const onKey = (e: KeyboardEvent) => {
    if (store.get(focusedWinAtom) !== m.winId || store.get(dialogsAtom).length || store.get(menuAtom) || store.get(progressAtom) || store.get(spotlightAtom)) return;
    const typing = isTyping(e.target);
    const run = (f: () => unknown) => {
      e.preventDefault();
      f();
    };
    if (e.metaKey) {
      const key = `${e.ctrlKey ? "⌃" : ""}${e.altKey ? "⌥" : ""}${e.shiftKey ? "⇧" : ""}${e.code.replace(/^(Key|Digit)/, "")}`;
      const anywhere: Record<string, () => unknown> = {
        F: focusSearch,
        "⌥F": focusSearch,
        "⇧G": goDialog,
        // 브라우저에서는 브라우저의 탭을 넘기는 단축키이므로 설치한 앱에서만 쓴다
        ...(isStandalone() ? { "⇧BracketLeft": () => shiftTab(-1), "⇧BracketRight": () => shiftTab(1) } : {}),
        "⌃S": () => m.setSettings({ showNav: !s.showNav }),
        "⇧P": () => m.setSettings({ showDetails: !s.showDetails }),
        "⌥N": cmd.newPlaylist,
      };
      if (anywhere[key]) return run(anywhere[key]);
      if (typing) return;
      const list: Record<string, () => unknown> = {
        A: cmd.selectAll,
        "⌥A": cmd.selectNone,
        C: cmd.copy,
        X: cmd.cut,
        "⌥V": () => cmd.paste(undefined, "", "cut"),
        Z: cmd.undo,
        O: () => !inBin && cmd.open(),
        ArrowDown: () => !inBin && cmd.open(),
        ArrowUp: m.up,
        BracketLeft: () => m.canBack && m.back(),
        BracketRight: () => m.canForward && m.forward(),
        I: () => cmd.properties(),
        Y: preview,
        D: () => pl && cmd.ops.duplicatePlaylist(pl),
        Backspace: trash,
        "⌥Backspace": () => cmd.remove(true),
        "⇧Backspace": cmd.emptyBin,
        ...Object.fromEntries(VIEWS.map(({ v }, i) => [`⌥${i + 1}`, () => setMode(v)])),
      };
      if (list[key]) run(list[key]);
      return; // ⌘V는 paste 이벤트에서 받는다
    }
    if (typing) return;
    if (e.ctrlKey) {
      if (e.key === "Enter") run(() => openMenuAtFocus(root.current!, m, cmd));
      return;
    }
    if (e.key === "Escape") return run(() => (quick ? setQuick(false) : m.tab.renaming ? m.setTab({ renaming: null }) : m.setSelection([], null, null)));
    // 단추에 초점이 있으면 Return과 Space는 그 단추의 것이다
    const onControl = !!(e.target as HTMLElement).closest?.("button, a, [role=tab], [role=menu]");
    if (e.key === "Enter") return void (onControl || inBin || run(cmd.rename));
    if (e.key === " ") return void (onControl || run(preview));
    if (moveFocus(e, m, root.current!, false)) return;
    if (!e.altKey) typeAhead(e.key, m);
  };
  const keyRef = useRef(onKey);
  keyRef.current = onKey;
  useEffect(() => {
    const f = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const below = (e: React.MouseEvent<HTMLElement>, items: MenuItem[]) => popup.openBelow(e.currentTarget, items);
  const btn = (label: string, icon: React.ReactNode, onClick: (e: React.MouseEvent<HTMLElement>) => void, disabled = false, key?: string, cls = "") => (
    <button className={`tool-btn ${cls}`} aria-label={label} title={key ? `${label} (${key})` : label} disabled={disabled} onClick={onClick}>
      {icon}
    </button>
  );
  const home = m.loc.kind === "home" && !m.globalSearch;

  return (
    <div ref={root} className="finder" data-side={showSide || undefined}>
      {showSide && (
        <>
          <aside className="side" style={{ width: side.width }}>
            <div className="side-top" onPointerDown={win.startDrag} onDoubleClick={win.toggleMax}>
              <Lights />
            </div>
            <Sidebar cmd={cmd} />
          </aside>
          <div className="split" onPointerDown={side.start} />
        </>
      )}
      <div className="main">
        <div
          className="toolbar"
          role="toolbar"
          aria-label="도구 막대"
          onPointerDown={win.startDrag}
          onDoubleClick={(e) => !(e.target as HTMLElement).closest("button, input") && win.toggleMax()}
        >
          {!showSide && <Lights />}
          <div className="capsule">
            {btn("뒤로", <Icon n="back" size={16} />, m.back, !m.canBack, "⌘[")}
            {btn("앞으로", <Icon n="chevron" size={16} />, m.forward, !m.canForward, "⌘]")}
          </div>
          <div className="title">
            <h1>{home ? "최근 항목" : m.globalSearch ? "검색 결과" : m.locTitle}</h1>
            {m.current && <small>{formatNumber(m.totalCount)}개 항목</small>}
          </div>
          {inBin ? (
            <div className="capsule text">
              <button className="tool-btn" disabled={!m.selectedBin.length} onClick={() => cmd.restoreSelected()}>
                되돌려 놓기
              </button>
              <button className="tool-btn" disabled={!m.bin.length} onClick={cmd.emptyBin}>
                비우기
              </button>
            </div>
          ) : (
            <>
              <div className="capsule views" role="group" aria-label="보기 방식">
                {VIEWS.map(({ v, label }, i) => (
                  <button key={v} className="tool-btn" aria-label={label} title={`${label} (⌥⌘${i + 1})`} aria-pressed={s.viewMode === v} onClick={() => setMode(v)}>
                    <Line n={v} />
                  </button>
                ))}
              </div>
              {btn("보기 방식", <Line n={s.viewMode} />, (e) => below(e, VIEWS.map(({ v, label }) => ({ label, checked: s.viewMode === v, onClick: () => setMode(v) }))), false, undefined, "single views-menu")}
              <div className="capsule">
                {btn(`정렬: ${SORT_LABELS[m.sort.key] ?? ""}`, <Icon n="sort" size={16} />, (e) => below(e, menus.sortMenu), home)}
                {btn("정리 도구", <Line n="tools" />, (e) => below(e, menus.toolsMenu), home, undefined, "wide")}
                {btn("링크 복사", <Icon n="share" size={16} />, () => cmd.share(), !menus.canShare, undefined, "wide")}
                {btn("휴지통으로 이동", <Icon n="trash" size={16} />, () => cmd.remove(false), !menus.canRemove, "⌘⌫", "wide")}
                {btn("동작 더 보기", <Icon n="more" size={16} />, (e) => {
                  const c = cmd.contextMenuFor(one ?? (m.selected[0] || null));
                  below(e, [...c.items, ...(c.quick?.length ? [line, ...c.quick] : [])]);
                })}
              </div>
              {btn(
                "새로 만들기",
                <Icon n="add" size={16} />,
                (e) =>
                  below(e, [
                    { label: "새로운 플레이리스트", shortcut: "⌥⌘N", onClick: () => cmd.newPlaylist() },
                    { label: "URL로 동영상 추가…", disabled: m.loc.kind !== "playlist" || m.readOnly, onClick: cmd.addByUrl },
                  ]),
                false,
                undefined,
                "single",
              )}
            </>
          )}
          <button className="tool-btn single pane-btn" aria-label="미리보기" title="미리보기 (⇧⌘P)" aria-pressed={s.showDetails} onClick={() => m.setSettings({ showDetails: !s.showDetails })}>
            <Line n="preview" />
          </button>
          <div className="search" data-open={searching || !!m.search || undefined}>
            <SearchField
              ref={search}
              label="검색"
              clearLabel="검색 지우기"
              placeholder="검색"
              value={m.search}
              onValueChange={m.setSearch}
              onFocus={() => setSearching(true)}
              onBlur={() => setSearching(false)}
              onKeyDown={(e) => {
                if (!e.metaKey) e.stopPropagation();
                if (e.key === "Escape") {
                  m.setSearch("");
                  e.currentTarget.blur();
                }
                if (e.key === "Enter" || e.key === "ArrowDown") root.current?.querySelector<HTMLElement>("[data-content-view]")?.focus();
              }}
            />
          </div>
        </div>
        {(m.tabs.length > 1 || view.tabBar) && <Tabs />}
        <div className="panes">
          <div className="content">{home ? <HomeView cmd={cmd} /> : <ContentView cmd={cmd} />}</div>
          {showPane && (
            <>
              <div className="split" data-line onPointerDown={pane.start} />
              <div className="preview" style={{ width: pane.width }}>
                <DetailsPane cmd={cmd} />
              </div>
            </>
          )}
        </div>
        {view.pathBar && <PathBar />}
        {view.statusBar && <StatusLine />}
      </div>
      {quick && front && m.selected.length > 0 && <QuickLook cmd={cmd} onClose={() => setQuick(false)} />}
    </div>
  );
}

const finderTitle = new Map<WinId, string>();

export function Finder({ winId }: { winId: WinId }) {
  const model = useExplorerModel(winId);
  return (
    <ExplorerProvider value={model}>
      <FinderInner />
    </ExplorerProvider>
  );
}

/** 열린 윈도우가 없을 때의 메뉴 */
export function idleMenus(store: ReturnType<typeof useStore>): MenuGroup[] {
  return [
    { title: "파일", items: [{ label: "새로운 윈도우", onClick: () => openExplorerWindow(store) }] },
    {
      title: "이동",
      items: [
        { label: "최근 항목", onClick: () => navigateExplorer(store, { kind: "home" }) },
        { label: "내 플레이리스트", onClick: () => navigateExplorer(store, { kind: "library" }) },
        { label: "휴지통", onClick: () => navigateExplorer(store, { kind: "recycle" }) },
      ],
    },
  ];
}

export const openShortcuts = (dialog: ReturnType<typeof useDialog>) => dialog((close) => <ShortcutsDialog list={SHORTCUTS} close={() => close()} />);
