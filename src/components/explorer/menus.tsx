"use client";

/** 명령 메뉴의 내용. Windows의 명령 모음과 macOS의 메뉴 막대가 함께 쓴다 */
import {
  Apps20Regular,
  ArrowDownload20Regular,
  ArrowMove20Regular,
  ArrowShuffle20Regular,
  ArrowSort20Regular,
  ArrowSortDown20Regular,
  ArrowSortUp20Regular,
  ArrowSwap20Regular,
  ArrowUndo20Regular,
  CheckboxChecked20Regular,
  CopySelect20Regular,
  DataBarVertical20Regular,
  DocumentCopy20Regular,
  EyeOff20Regular,
  FolderAdd20Regular,
  Grid20Regular,
  Info20Regular,
  Keyboard20Regular,
  LayoutColumnTwo20Regular,
  Link20Regular,
  PanelLeft20Regular,
  Play20Regular,
  SelectAllOff20Regular,
  SelectAllOn20Regular,
  Settings20Regular,
  TextBulletListLtr20Regular,
} from "@fluentui/react-icons";
import { useDialog } from "@/hooks/ui";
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

export function useMenus(cmd: Commands, openSettings: () => void) {
  const m = useExplorer();
  const dialog = useDialog();
  const hasSel = m.selected.length > 0;
  const inPlaylist = m.loc.kind === "playlist";
  const ro = m.readOnly && m.loc.kind !== "library";
  const selVideosRO = m.selectedVideos.some((v) => v.playlistId === m.likesId) || (inPlaylist && m.readOnly) || m.globalSearch;
  const single = m.selected.length === 1;
  const s = m.settings;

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

  return {
    newMenu,
    sortMenu,
    viewMenu,
    toolsMenu,
    moreMenu,
    inPlaylist,
    canCut: m.selectedVideos.length > 0 && !selVideosRO,
    canCopy: m.selectedVideos.length > 0 || m.selectedPlaylists.length > 0,
    canRename: (single && m.selectedPlaylists.length === 1 && !m.selectedPlaylists[0].readOnly) || (inPlaylist && !ro && !hasSel),
    canShare: hasSel || !!m.current,
    canRemove: hasSel && !(m.selectedVideos.length > 0 && selVideosRO && !m.globalSearch) && !m.selected.every((e) => e.kind === "playlist" && e.playlist.readOnly),
  };
}
