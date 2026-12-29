"use client";

import {
  Info24Regular,
  Keyboard24Regular,
  LockClosed20Regular,
  Power20Regular,
  Search16Regular,
  Settings24Regular,
  SignOut20Regular,
  Home24Regular,
  Globe24Regular,
  ArrowDownload20Regular,
  ShareIos20Regular,
  AddSquare24Regular,
} from "@fluentui/react-icons";
import { useAtom, useAtomValue, useStore } from "jotai";
import { Button, IconButton, SearchField } from "os-native-ui";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from "react";
import { usePlaylists } from "@/hooks/data";
import { useContextMenu, useDialog } from "@/hooks/ui";
import { formatDate } from "@/lib/format";
import { recentAtom, sessionAtom, startMenuOpenAtom } from "@/store/atoms";
import { AboutDialog, SettingsDialog, ShortcutsDialog } from "../explorer/dialogs";
import { AppIcon, FolderIcon, PlayerAppIcon, RecycleBinIcon, Thumb } from "../icons";
import { navigateExplorer, showWindow } from "./nav";
import { resetDemoData } from "@/lib/backend/demo";
import { useInstall } from "@/hooks/install";
import { Dialog } from "./Dialog";

function IosInstallDialog({ close }: { close: () => void }) {
  return (
    <Dialog
      title="홈 화면에 추가"
      // eslint-disable-next-line @next/next/no-img-element
      icon={<img src="/icons/icon-192.png" alt="" className="h-10 w-10 rounded-[10px]" />}
      onClose={close}
      footer={
        <Button variant="primary" onClick={close}>
          확인
        </Button>
      }
    >
      <p className="text-fg2">Safari에서 홈 화면에 추가하면 주소 표시줄 없이 앱처럼 전체 화면으로 실행됩니다.</p>
      <ol className="mt-4 space-y-3 text-[13.5px]">
        <li className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[12px] font-semibold text-[var(--on-accent)]">1</span>
          <span>
            아래(또는 위) 막대의 <ShareIos20Regular className="mx-0.5 inline -translate-y-px text-accent" /> <b>공유</b> 단추를 누릅니다.
          </span>
        </li>
        <li className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[12px] font-semibold text-[var(--on-accent)]">2</span>
          <span>
            <AddSquare24Regular className="mx-0.5 inline h-5 w-5 -translate-y-px" /> <b>홈 화면에 추가</b>를 고릅니다.
          </span>
        </li>
        <li className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[12px] font-semibold text-[var(--on-accent)]">3</span>
          <span>
            오른쪽 위 <b>추가</b>를 누르면 끝!
          </span>
        </li>
      </ol>
    </Dialog>
  );
}

export interface StartMenuHandle {
  focusSearch: () => void;
}

export const StartMenu = forwardRef<StartMenuHandle, { onSignOut: () => void; onLock: () => void }>(function StartMenu(
  { onSignOut, onLock },
  ref,
) {
  const [open, setOpen] = useAtom(startMenuOpenAtom);
  const session = useAtomValue(sessionAtom);
  const mode = session?.mode ?? "demo";
  const recent = useAtomValue(recentAtom)[mode] ?? [];
  const { data: playlists } = usePlaylists();
  const store = useStore();
  const dialog = useDialog();
  const menu = useContextMenu();
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const install = useInstall();

  useImperativeHandle(ref, () => ({
    focusSearch: () => {
      setOpen(true);
      setTimeout(() => input.current?.focus(), 30);
    },
  }));

  useEffect(() => {
    if (!open) {
      setQ("");
      return;
    }
    setTimeout(() => input.current?.focus(), 30);
    const close = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (panel.current?.contains(t) || t.closest("[data-start-button]") || t.closest(".menu")) return;
      setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", key);
    };
  }, [open, setOpen]);

  if (!open) return null;

  const done = () => setOpen(false);
  const results = q.trim() ? (playlists ?? []).filter((p) => p.title.toLowerCase().includes(q.trim().toLowerCase())) : [];

  const pinned: { label: string; icon: React.ReactNode; run: () => void }[] = [
    { label: "YouTube 탐색기", icon: <AppIcon size={32} />, run: () => navigateExplorer(store, { kind: "home" }) },
    { label: "내 플레이리스트", icon: <FolderIcon size={32} />, run: () => navigateExplorer(store, { kind: "library" }) },
    ...(session?.user.likesPlaylistId
      ? [{ label: "좋아요", icon: <FolderIcon size={32} special="likes" />, run: () => navigateExplorer(store, { kind: "playlist", id: session.user.likesPlaylistId! }) }]
      : []),
    { label: "미디어 플레이어", icon: <PlayerAppIcon size={32} />, run: () => showWindow(store, "player") },
    { label: "휴지통", icon: <RecycleBinIcon size={32} />, run: () => navigateExplorer(store, { kind: "recycle" }) },
    {
      label: "설정",
      icon: <Settings24Regular className="text-fg2" />,
      run: () =>
        dialog((close) => (
          <SettingsDialog
            close={() => close()}
            mode={mode}
            onResetDemo={() => {
              resetDemoData();
              window.location.reload();
            }}
          />
        )),
    },
    { label: "바로 가기 키", icon: <Keyboard24Regular className="text-fg2" />, run: () => dialog((close) => <ShortcutsDialog close={() => close()} />) },
    { label: "YouTube", icon: <Globe24Regular className="text-[#e81224]" />, run: () => window.open("https://www.youtube.com/feed/playlists", "_blank", "noopener") },
    { label: "정보", icon: <Info24Regular className="text-fg2" />, run: () => dialog((close) => <AboutDialog close={() => close()} />) },
    { label: "홈", icon: <Home24Regular className="text-accent" />, run: () => navigateExplorer(store, { kind: "home" }) },
  ];

  return (
    <div
      ref={panel}
      className="acrylic anim-start fixed z-[850] flex w-[640px] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-[8px]"
      style={{
        bottom: "calc(var(--taskbar-h) + 12px)",
        left: "max(calc(8px + var(--sal)), calc(50% - 320px))",
        height: "min(720px, calc(100dvh - var(--taskbar-h) - var(--sat) - 24px))",
        background: "var(--menu)",
        boxShadow: "var(--shadow-menu)",
      }}
      role="dialog"
      aria-label="시작 메뉴"
    >
      <div className="px-8 pt-8">
        <SearchField
          ref={input}
          style={{ "--nui-search-field-height": "36px", "--nui-search-field-radius": "18px", "--nui-search-field-icon-order": -1, "--nui-search-field-icon-size": "16px" } as CSSProperties}
          label="플레이리스트 검색"
          clearLabel="검색 지우기"
          placeholder="플레이리스트 검색"
          value={q}
          onValueChange={setQ}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter" && q.trim()) {
              if (results[0]) navigateExplorer(store, { kind: "playlist", id: results[0].id });
              else navigateExplorer(store, { kind: "library" }, { search: q.trim() });
              done();
            }
          }}
        />
      </div>

      <div className="scroll min-h-0 flex-1 px-8 py-6">
        {q.trim() ? (
          <>
            <div className="mb-2 text-[13px] font-semibold">검색 결과</div>
            {results.map((p) => (
              <button
                key={p.id}
                className="flex w-full items-center gap-3 rounded-[4px] p-2 text-left hover:bg-[var(--hover)]"
                onClick={() => {
                  navigateExplorer(store, { kind: "playlist", id: p.id });
                  done();
                }}
              >
                <FolderIcon size={32} thumb={p.thumbnail} />
                <span className="flex-1 truncate text-[13px]">{p.title}</span>
                <span className="text-[12px] text-fg3">{p.itemCount}개</span>
              </button>
            ))}
            <button
              className="mt-2 flex w-full items-center gap-3 rounded-[4px] p-2 text-left hover:bg-[var(--hover)]"
              onClick={() => {
                navigateExplorer(store, { kind: "library" }, { search: q.trim() });
                done();
              }}
            >
              <Search16Regular className="mx-2 text-accent" />
              <span className="text-[13px]">
                모든 플레이리스트에서 &apos;{q.trim()}&apos; 동영상 검색
              </span>
            </button>
          </>
        ) : (
          <>
            <div className="mb-3 text-[13px] font-semibold">고정됨</div>
            <div className="grid grid-cols-3 gap-1 sm:grid-cols-5">
              {pinned.map((p) => (
                <button
                  key={p.label}
                  className="flex h-[84px] flex-col items-center justify-center gap-2 rounded-[4px] hover:bg-[var(--hover)]"
                  onClick={() => {
                    p.run();
                    done();
                  }}
                >
                  <span className="flex h-8 items-center">{p.icon}</span>
                  <span className="w-full truncate px-1 text-center text-[12px]">{p.label}</span>
                </button>
              ))}
            </div>
            <div className="mb-3 mt-6 text-[13px] font-semibold">추천</div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {recent.slice(0, 6).map((r) => (
                <button
                  key={`${r.playlistId}-${r.videoId}-${r.at}`}
                  className="flex items-center gap-3 rounded-[4px] p-2 text-left hover:bg-[var(--hover)]"
                  onClick={() => {
                    if (r.playlistId) navigateExplorer(store, { kind: "playlist", id: r.playlistId });
                    else window.open(`https://www.youtube.com/watch?v=${r.videoId}`, "_blank", "noopener");
                    done();
                  }}
                >
                  {r.videoId ? (
                    <span className="w-12 shrink-0">
                      <Thumb src={r.thumbnail} rounded={3} showDuration={false} />
                    </span>
                  ) : (
                    <FolderIcon size={32} thumb={r.thumbnail} />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px]">{r.title}</span>
                    <span className="block text-[11.5px] text-fg3">{formatDate(r.at)}</span>
                  </span>
                </button>
              ))}
              {recent.length === 0 && <div className="text-[12px] text-fg3">최근 항목이 없습니다. 플레이리스트를 열면 여기에 추천으로 표시됩니다.</div>}
            </div>
          </>
        )}
      </div>

      <div className="flex h-16 shrink-0 items-center justify-between border-t border-[var(--stroke)] px-5 sm:px-10" style={{ background: "var(--stroke-soft)" }}>
        <div className="flex items-center gap-3">
          {session?.user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={session.user.avatar} alt="" className="h-8 w-8 rounded-full" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-[13px] font-semibold text-[var(--on-accent)]">
              {(session?.user.name ?? "?").slice(0, 1)}
            </span>
          )}
          <span className="text-[13px]">
            {session?.user.name}
            {mode === "demo" && <span className="ml-2 chip">데모</span>}
          </span>
        </div>
        <span className="flex-1" />
        {install.available && (
          <button
            className="tool mr-1"
            title="이 기기에 앱으로 설치"
            onClick={async () => {
              if (install.ios) {
                done();
                dialog((close) => <IosInstallDialog close={() => close()} />);
              } else if (await install.install()) done();
            }}
          >
            <ArrowDownload20Regular />
            <span className="hidden sm:inline">앱 설치</span>
          </button>
        )}
        <IconButton
          label="전원"
          title="전원"
          onClick={(e) =>
            menu.open({ clientX: e.clientX - 160, clientY: e.clientY - 110 }, [
              { label: "잠금", icon: <LockClosed20Regular />, onClick: () => { done(); onLock(); } },
              { label: "로그아웃", icon: <SignOut20Regular />, onClick: () => { done(); onSignOut(); } },
            ])
          }
        >
          <Power20Regular />
        </IconButton>
      </div>
    </div>
  );
});
