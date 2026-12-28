"use client";

import {
  AddCircle20Regular,
  ArrowDownload20Regular,
  ArrowRepeatAll20Regular,
  ArrowShuffle20Regular,
  ArrowSort20Regular,
  ArrowSortDown20Regular,
  ArrowSortUp20Regular,
  ArrowUndo20Regular,
  ChevronDown12Regular,
  ClipboardPaste20Regular,
  Copy20Regular,
  CopySelect20Regular,
  Cut20Regular,
  DataBarVertical20Regular,
  Delete20Regular,
  DeleteDismiss20Regular,
  DocumentCopy20Regular,
  EyeOff20Regular,
  FolderAdd20Regular,
  Grid20Regular,
  Info20Regular,
  Keyboard20Regular,
  LayoutColumnTwo20Regular,
  Link20Regular,
  MoreHorizontal20Regular,
  PanelLeft20Regular,
  PanelRight20Regular,
  Play20Regular,
  Rename20Regular,
  SelectAllOff20Regular,
  SelectAllOn20Regular,
  Settings20Regular,
  Share20Regular,
  TextBulletListLtr20Regular,
  Wand20Regular,
  ArrowMove20Regular,
  CheckboxChecked20Regular,
  ArrowSwap20Regular,
  Apps20Regular,
} from "@fluentui/react-icons";
import { useContextMenu, useDialog } from "@/hooks/ui";
import type { ViewMode } from "@/lib/types";
import type { MenuItem } from "@/store/atoms";
import { ShortcutsDialog } from "./dialogs";
import { SORT_LABELS, VIEW_LABELS, sortKeysFor, type Commands } from "./commands";
import { useExplorer } from "./model";

export const VIEW_ICONS: Record<ViewMode, React.ReactNode> = {
  large: <Grid20Regular />,
  medium: <Apps20Regular />,
  tiles: <LayoutColumnTwo20Regular />,
  details: <TextBulletListLtr20Regular />,
};

function Sep() {
  return <div className="mx-1 h-6 w-px shrink-0 bg-[var(--stroke-2)]" />;
}

export function CommandBar({ cmd, openSettings }: { cmd: Commands; openSettings: () => void }) {
  const m = useExplorer();
  const menu = useContextMenu();
  const dialog = useDialog();
  const hasSel = m.selected.length > 0;
  const inPlaylist = m.loc.kind === "playlist";
  const ro = m.readOnly && m.loc.kind !== "library";
  const selVideosRO = m.selectedVideos.some((v) => v.playlistId === m.likesId) || (inPlaylist && m.readOnly) || m.globalSearch;
  const single = m.selected.length === 1;
  const s = m.settings;

  const dd = (el: HTMLElement, items: MenuItem[]) => menu.openBelow(el, items, 220);

  const sortMenu: MenuItem[] = [
    ...sortKeysFor(m).map((k) => ({
      label: SORT_LABELS[k],
      checked: m.sort.key === k,
      onClick: () => m.setSort({ key: k, dir: m.sort.key === k ? m.sort.dir : k === "views" || k === "addedAt" || k === "published" || k === "deletedAt" ? "desc" : "asc" }),
    })),
    { divider: true },
    { label: "오름차순", icon: <ArrowSortUp20Regular />, checked: m.sort.dir === "asc", onClick: () => m.setSort({ ...m.sort, dir: "asc" }) },
    { label: "내림차순", icon: <ArrowSortDown20Regular />, checked: m.sort.dir === "desc", onClick: () => m.setSort({ ...m.sort, dir: "desc" }) },
  ];

  const viewMenu: MenuItem[] = [
    ...(["large", "medium", "tiles", "details"] as ViewMode[]).map((v) => ({
      label: VIEW_LABELS[v],
      icon: VIEW_ICONS[v],
      checked: s.viewMode === v,
      onClick: () => m.setSettings({ viewMode: v }),
    })),
    { divider: true },
    {
      label: "표시",
      icon: <PanelLeft20Regular />,
      submenu: [
        { label: "탐색 창", checked: s.showNav, onClick: () => m.setSettings({ showNav: !s.showNav }) },
        { label: "세부 정보 창", checked: s.showDetails, shortcut: "Alt+Shift+P", onClick: () => m.setSettings({ showDetails: !s.showDetails }) },
        { label: "미리 보기 (재생)", checked: s.showPreview, shortcut: "Alt+P", onClick: () => m.setSettings({ showPreview: !s.showPreview, showDetails: true }) },
        { divider: true },
        { label: "항목 확인란", checked: s.checkboxes, onClick: () => m.setSettings({ checkboxes: !s.checkboxes }) },
      ],
    },
  ];

  const toolsMenu: MenuItem[] = inPlaylist
    ? [
        { label: "중복 항목 선택", icon: <CopySelect20Regular />, disabled: !m.items?.length, onClick: cmd.selectDuplicates },
        { label: "사용할 수 없는 동영상 선택", icon: <EyeOff20Regular />, disabled: !m.items?.length, onClick: cmd.selectUnavailable },
        { divider: true },
        { label: "모두 재생", icon: <Play20Regular />, disabled: !m.items?.length, onClick: () => cmd.play(m.items ?? [], 0, m.current?.title) },
        {
          label: "무작위 재생",
          icon: <ArrowShuffle20Regular />,
          disabled: !m.items?.length,
          onClick: () => {
            const a = [...(m.items ?? [])].sort(() => Math.random() - 0.5);
            cmd.play(a, 0, m.current?.title);
          },
        },
        { divider: true },
        {
          label: m.sort.key === "position" && m.sort.dir === "asc" ? "현재 정렬 순서로 저장 (먼저 정렬을 바꾸세요)" : `'${SORT_LABELS[m.sort.key]}' 순서를 YouTube에 저장`,
          icon: <ArrowSort20Regular />,
          disabled: ro || !m.items?.length || (m.sort.key === "position" && m.sort.dir === "asc"),
          onClick: () => cmd.saveOrder("sort"),
        },
        { label: "무작위로 섞어서 저장", icon: <ArrowShuffle20Regular />, disabled: ro || (m.items?.length ?? 0) < 2, onClick: () => cmd.saveOrder("shuffle") },
        { label: "순서 뒤집어서 저장", icon: <ArrowSwap20Regular />, disabled: ro || (m.items?.length ?? 0) < 2, onClick: () => cmd.saveOrder("reverse") },
        { divider: true },
        {
          label: "내보내기",
          icon: <ArrowDownload20Regular />,
          disabled: !m.current,
          submenu: [
            { label: "CSV (엑셀에서 열기)", onClick: () => cmd.exportPlaylist("csv") },
            { label: "JSON", onClick: () => cmd.exportPlaylist("json") },
            { label: "링크 목록 (TXT)", onClick: () => cmd.exportPlaylist("txt") },
          ],
        },
      ]
    : [
        { label: "모든 플레이리스트 백업 (JSON)", icon: <ArrowDownload20Regular />, disabled: !m.playlists?.length, onClick: cmd.backupAll },
        {
          label: m.indexAll ? "전체 색인 완료됨" : "전체 색인 만들기 (검색·중복 찾기용)",
          icon: <DataBarVertical20Regular />,
          disabled: m.indexAll,
          onClick: () => m.setIndexAll(true),
        },
      ];

  const moreMenu: MenuItem[] = [
    { label: "모두 선택", icon: <SelectAllOn20Regular />, shortcut: "Ctrl+A", onClick: cmd.selectAll },
    { label: "선택 안 함", icon: <SelectAllOff20Regular />, onClick: cmd.selectNone },
    { label: "선택 영역 반전", icon: <CheckboxChecked20Regular />, onClick: cmd.invert },
    { divider: true },
    { label: "실행 취소", icon: <ArrowUndo20Regular />, shortcut: "Ctrl+Z", onClick: () => cmd.undo() },
    { divider: true },
    { label: "이동할 위치...", icon: <ArrowMove20Regular />, disabled: !m.selectedVideos.length || selVideosRO, onClick: cmd.moveTo },
    { label: "복사할 위치...", icon: <DocumentCopy20Regular />, disabled: !m.selectedVideos.length && !m.selectedPlaylists.length, onClick: cmd.copyTo },
    { label: "링크 복사", icon: <Link20Regular />, disabled: !hasSel && !m.current, onClick: () => cmd.share() },
    { divider: true },
    { label: "속성", icon: <Info20Regular />, shortcut: "Alt+Enter", disabled: !hasSel && !m.current, onClick: () => cmd.properties() },
    { label: "설정", icon: <Settings20Regular />, onClick: openSettings },
    { label: "바로 가기 키", icon: <Keyboard20Regular />, onClick: () => dialog((close) => <ShortcutsDialog close={() => close()} />) },
  ];

  const newMenu: MenuItem[] = [
    { label: "플레이리스트", icon: <FolderAdd20Regular />, shortcut: "Ctrl+Shift+N", onClick: cmd.newPlaylist },
    { label: "URL로 동영상 추가", icon: <Link20Regular />, disabled: !inPlaylist || ro, onClick: cmd.addByUrl },
  ];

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
          <button className="icon-btn" title="잘라내기 (Ctrl+X)" aria-label="잘라내기" disabled={!m.selectedVideos.length || selVideosRO} onClick={cmd.cut}>
            <Cut20Regular />
          </button>
          <button className="icon-btn" title="복사 (Ctrl+C)" aria-label="복사" disabled={!m.selectedVideos.length && !m.selectedPlaylists.length} onClick={cmd.copy}>
            <Copy20Regular />
          </button>
          <button className="icon-btn" title="붙여넣기 (Ctrl+V)" aria-label="붙여넣기" disabled={!cmd.canPaste} onClick={() => cmd.paste()}>
            <ClipboardPaste20Regular />
          </button>
          <button
            className="icon-btn"
            title="이름 바꾸기 (F2)"
            aria-label="이름 바꾸기"
            disabled={!(single && m.selectedPlaylists.length === 1 && !m.selectedPlaylists[0].readOnly) && !(inPlaylist && !ro && !hasSel)}
            onClick={cmd.rename}
          >
            <Rename20Regular />
          </button>
          <button className="icon-btn" title="공유 (링크 복사)" aria-label="공유" disabled={!hasSel && !m.current} onClick={() => cmd.share()}>
            <Share20Regular />
          </button>
          <button
            className="icon-btn"
            title="삭제 (Delete)"
            aria-label="삭제"
            disabled={!hasSel || (m.selectedVideos.length > 0 && selVideosRO && !m.globalSearch) || m.selected.every((e) => e.kind === "playlist" && e.playlist.readOnly)}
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
