"use client";

import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import { Button } from "os-native-ui";
import { useEffect, useRef, useState } from "react";
import { AboutDialog } from "@/components/explorer/dialogs";
import { useQuota } from "@/components/explorer/HomeView";
import { AppIcon } from "@/components/icons";
import { Dialog } from "@/components/shell/Dialog";
import { useInstall } from "@/hooks/install";
import { useDialog } from "@/hooks/ui";
import { formatNumber } from "@/lib/format";
import { focusedWinAtom, playerAtom, sessionAtom, settingsAtom, windowsAtom, type MenuItem } from "@/store/atoms";
import { idleMenus, openShortcuts } from "./Finder";
import { Icon } from "./icons";
import { MenuPanel, useDismiss } from "./Menu";
import { frontFinder, minimize, openSettings, spotlightAtom, type MenuGroup } from "./state";

const line: MenuItem = { divider: true };

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(t);
  }, []);
  return (
    <time dateTime={now.toISOString()}>
      {now.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" })} {now.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}
    </time>
  );
}

function InstallHelp({ close }: { close: () => void }) {
  return (
    <Dialog title="Dock에 추가" onClose={close} width={420} footer={<Button variant="primary" onClick={close}>확인</Button>}>
      Safari 메뉴 막대에서 <b>파일 → Dock에 추가</b>를 고르면, 주소 막대 없이 앱처럼 따로 열 수 있습니다.
    </Dialog>
  );
}

export function MenuBar({ onLock, onSignOut }: { onLock: () => void; onSignOut: () => void }) {
  const store = useStore();
  const dialog = useDialog();
  const install = useInstall();
  const session = useAtomValue(sessionAtom);
  const [settings, setSettings] = useAtom(settingsAtom);
  const [player, setPlayer] = useAtom(playerAtom);
  const focused = useAtomValue(focusedWinAtom);
  const kind = useAtomValue(windowsAtom)[focused ?? ""]?.kind;
  const setSpot = useSetAtom(spotlightAtom);
  const left = Math.max(0, settings.dailyQuota - useQuota());
  const [open, setOpen] = useState<number | null>(null);
  const bar = useRef<HTMLElement>(null);
  const close = () => setOpen(null);
  useDismiss(open !== null, close, ".mac-menu, .menubar button");

  const about = () => dialog((c) => <AboutDialog close={() => c()} />);
  const app = kind === "player" ? "미디어 플레이어" : kind === "settings" ? "설정" : "YouTube 탐색기";

  // 메뉴 내용은 열려 있을 때만 만든다
  const groups = (): MenuGroup[] => {
    const finder = frontFinder(store);
    const own = kind === "player" && player ? playerMenus() : (finder?.menus() ?? idleMenus(store));
    return [
      {
        title: "앱",
        items: [
          { label: "YouTube 탐색기에 관하여", onClick: about },
          line,
          { label: "설정…", onClick: () => openSettings(store) },
          ...(install.available || install.mac
            ? [{ label: "앱으로 설치…", onClick: () => (install.mac ? void dialog((c) => <InstallHelp close={() => c()} />) : void install.install()) }]
            : []),
          line,
          { label: "화면 잠금", onClick: onLock },
          { label: `${session?.user.name ?? ""} 로그아웃…`, onClick: onSignOut },
        ],
      },
      {
        title: app,
        items: [
          { label: `${app} 가리기`, disabled: !focused, onClick: () => focused && minimize(store, focused) },
          { label: "휴지통 비우기…", shortcut: "⇧⌘⌫", disabled: !finder, onClick: () => void finder?.cmd.emptyBin() },
          { label: "모든 플레이리스트 백업…", disabled: !finder, onClick: () => void finder?.cmd.backupAll() },
        ],
      },
      ...own,
      {
        title: "도움말",
        items: [
          { label: "플레이리스트와 동영상 검색", shortcut: "⌘K", onClick: () => setSpot(true) },
          { label: "키보드 단축키", onClick: () => void openShortcuts(dialog) },
          { label: "YouTube 열기", onClick: () => window.open("https://www.youtube.com/feed/playlists", "_blank", "noopener") },
        ],
      },
    ];
  };

  const playerMenus = (): MenuGroup[] => {
    const go = (index: number) => setPlayer((p) => (p ? { ...p, index } : p));
    const i = player!.index;
    return [
      {
        title: "재생",
        items: [
          { label: "다음 동영상", disabled: i >= player!.queue.length - 1, onClick: () => go(i + 1) },
          { label: "이전 동영상", disabled: i === 0, onClick: () => go(i - 1) },
          line,
          ...player!.queue.slice(0, 20).map((q, n) => ({ label: q.title, checked: n === i, onClick: () => go(n) })),
        ],
      },
    ];
  };

  const titles = [
    "앱",
    app,
    ...(kind === "player" && player ? ["재생"] : !frontFinderOpen(store) ? ["파일", "이동"] : ["파일", "편집", "보기", "이동", "윈도우"]),
    "도움말",
  ];
  const status: MenuItem[] = [
    { label: `남은 API 할당량 ${formatNumber(left)} / ${formatNumber(settings.dailyQuota)}`, disabled: true },
    line,
    ...(["system", "light", "dark"] as const).map((t) => ({ label: t === "system" ? "화면 모드 자동" : t === "light" ? "라이트 모드" : "다크 모드", checked: settings.theme === t, onClick: () => setSettings({ theme: t }) })),
    line,
    { label: "설정…", onClick: () => openSettings(store) },
  ];
  const STATUS = titles.length;
  const rect = (i: number) => bar.current?.querySelector(`[data-m="${i}"]`)?.getBoundingClientRect();
  const r = open === null ? undefined : rect(open);
  const items = open === null ? [] : open === STATUS ? status : (groups()[open]?.items ?? []);
  const side = (d: 1 | -1) => setOpen((i) => ((i ?? 0) + d + STATUS + 1) % (STATUS + 1));

  const top = (i: number, children: React.ReactNode, label: string) => (
    <button
      key={i}
      data-m={i}
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={open === i}
      aria-label={label}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault(); // 초점은 목록에 남긴다
        setOpen(open === i ? null : i);
      }}
      onClick={(e) => e.detail === 0 && setOpen(open === i ? null : i)}
      onPointerEnter={() => open !== null && open !== i && setOpen(i)}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") return e.preventDefault(), e.stopPropagation(), setOpen(i);
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        bar.current?.querySelector<HTMLElement>(`[data-m="${(i + d + STATUS + 1) % (STATUS + 1)}"]`)?.focus();
      }}
    >
      {children}
    </button>
  );

  return (
    <header ref={bar} className="menubar" role="menubar" aria-label="메뉴 막대">
      {titles.map((t, i) => top(i, i === 0 ? <AppIcon size={17} /> : i === 1 ? <b>{t}</b> : t, t))}
      <span className="gap" />
      {session?.mode === "demo" && <span className="demo">데모</span>}
      {top(STATUS, <><Icon n="quota" size={14} /> {formatNumber(left)}</>, `상태: 남은 할당량 ${formatNumber(left)}`)}
      <button aria-label="검색 (⌘K)" title="검색 (⌘K)" onClick={() => setSpot(true)}>
        <Icon n="search" size={15} />
      </button>
      <Clock />
      {open !== null && r && <MenuPanel key={open} label={open === STATUS ? "상태" : titles[open]} items={items} at={{ left: r.left, top: r.bottom + 4 }} onDone={close} onSide={side} />}
    </header>
  );
}

function frontFinderOpen(store: ReturnType<typeof useStore>) {
  return Object.values(store.get(windowsAtom)).some((w) => w.kind === "explorer" && w.open);
}
