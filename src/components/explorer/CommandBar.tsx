"use client";

import {
  AddCircle20Regular,
  ArrowRepeatAll20Regular,
  ArrowSort20Regular,
  ArrowUndo20Regular,
  ChevronDown12Regular,
  ClipboardPaste20Regular,
  Copy20Regular,
  Cut20Regular,
  Delete20Regular,
  DeleteDismiss20Regular,
  MoreHorizontal20Regular,
  PanelRight20Regular,
  Rename20Regular,
  Share20Regular,
  Wand20Regular,
} from "@fluentui/react-icons";
import { useContextMenu } from "@/hooks/ui";
import type { MenuItem } from "@/store/atoms";
import type { Commands } from "./commands";
import { VIEW_ICONS, useMenus } from "./menus";
import { useExplorer } from "./model";

function Sep() {
  return <div className="mx-1 h-6 w-px shrink-0 bg-[var(--stroke-2)]" />;
}

export function CommandBar({ cmd, openSettings }: { cmd: Commands; openSettings: () => void }) {
  const m = useExplorer();
  const menu = useContextMenu();
  const s = m.settings;
  const { newMenu, sortMenu, viewMenu, toolsMenu, moreMenu, canCut, canCopy, canRename, canShare, canRemove } = useMenus(cmd, openSettings);

  const dd = (el: HTMLElement, items: MenuItem[]) => menu.openBelow(el, items, 220);

  return (
    <div
      className="flex h-12 shrink-0 items-center gap-0.5 overflow-hidden border-b border-[var(--stroke)] px-2"
      style={{ background: "var(--tab-active)" }}
      role="toolbar"
      aria-label="명령 모음"
    >
      {m.loc.kind === "recycle" ? (
        <>
          <button className="tool" disabled={!m.selectedBin.length} onClick={() => cmd.restoreSelected()}>
            <ArrowUndo20Regular /> <span className="hidden md:inline">선택한 항목 복원</span>
          </button>
          <button className="tool" disabled={!m.bin.length} onClick={() => cmd.restoreSelected(m.bin)}>
            <ArrowRepeatAll20Regular /> <span className="hidden md:inline">모든 항목 복원</span>
          </button>
          <button className="tool" disabled={!m.bin.length} onClick={cmd.emptyBin}>
            <DeleteDismiss20Regular /> <span className="hidden md:inline">휴지통 비우기</span>
          </button>
        </>
      ) : (
        <>
          <button className="tool !px-2.5" onClick={(e) => dd(e.currentTarget, newMenu)}>
            <AddCircle20Regular className="text-accent" /> <span className="hidden md:inline">새로 만들기</span>
            <ChevronDown12Regular />
          </button>
          <Sep />
          <button className="icon-btn" title="잘라내기 (Ctrl+X)" aria-label="잘라내기" disabled={!canCut} onClick={cmd.cut}>
            <Cut20Regular />
          </button>
          <button className="icon-btn" title="복사 (Ctrl+C)" aria-label="복사" disabled={!canCopy} onClick={cmd.copy}>
            <Copy20Regular />
          </button>
          <button className="icon-btn" title="붙여넣기 (Ctrl+V)" aria-label="붙여넣기" disabled={!cmd.canPaste} onClick={() => cmd.paste()}>
            <ClipboardPaste20Regular />
          </button>
          <button
            className="icon-btn"
            title="이름 바꾸기 (F2)"
            aria-label="이름 바꾸기"
            disabled={!canRename}
            onClick={cmd.rename}
          >
            <Rename20Regular />
          </button>
          <button className="icon-btn" title="공유 (링크 복사)" aria-label="공유" disabled={!canShare} onClick={() => cmd.share()}>
            <Share20Regular />
          </button>
          <button
            className="icon-btn"
            title="삭제 (Delete)"
            aria-label="삭제"
            disabled={!canRemove}
            onClick={() => cmd.remove(false)}
          >
            <Delete20Regular />
          </button>
        </>
      )}
      <Sep />
      <button className="tool" onClick={(e) => dd(e.currentTarget, sortMenu)} disabled={m.loc.kind === "home" && !m.globalSearch}>
        <ArrowSort20Regular /> <span className="hidden lg:inline">정렬</span>
        <ChevronDown12Regular />
      </button>
      <button className="tool" onClick={(e) => dd(e.currentTarget, viewMenu)}>
        {VIEW_ICONS[s.viewMode]} <span className="hidden lg:inline">보기</span>
        <ChevronDown12Regular />
      </button>
      {m.loc.kind !== "recycle" && (
        <button className="tool" onClick={(e) => dd(e.currentTarget, toolsMenu)} disabled={m.loc.kind === "home"}>
          <Wand20Regular /> <span className="hidden lg:inline">정리 도구</span>
          <ChevronDown12Regular />
        </button>
      )}
      <button className="icon-btn" title="더 보기" aria-label="더 보기" onClick={(e) => dd(e.currentTarget, moreMenu)}>
        <MoreHorizontal20Regular />
      </button>
      <div className="flex-1" />
      <button
        className="tool"
        data-active={s.showDetails}
        onClick={() => m.setSettings({ showDetails: !s.showDetails })}
        title="세부 정보 창 (Alt+Shift+P)"
      >
        <PanelRight20Regular /> <span className="hidden lg:inline">세부 정보</span>
      </button>
    </div>
  );
}
