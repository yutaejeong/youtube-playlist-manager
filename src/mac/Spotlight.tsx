"use client";

import { useAtom, useStore } from "jotai";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FolderIcon, Thumb } from "@/components/icons";
import { navigateExplorer } from "@/components/shell/nav";
import { useAllItems, usePlaylists } from "@/hooks/data";
import { AppTile, Icon } from "./icons";
import { openSettings, spotlightAtom } from "./state";

interface Hit {
  key: string;
  group: string;
  label: string;
  note?: string;
  icon: ReactNode;
  run: () => void;
}

/** 어디서나 플레이리스트와 동영상을 찾아 바로 연다 (⌘K) */
function Panel({ close }: { close: () => void }) {
  const store = useStore();
  const { data: playlists } = usePlaylists();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const t = q.trim().toLowerCase();
  const all = useAllItems(t.length > 1);
  const box = useRef<HTMLDivElement>(null);

  const hits = useMemo<Hit[]>(() => {
    if (!t) return [];
    const has = (...s: (string | undefined)[]) => t.split(/\s+/).every((w) => s.join(" ").toLowerCase().includes(w));
    const places: Hit[] = [
      { label: "최근 항목", icon: <Icon n="history" size={20} />, run: () => navigateExplorer(store, { kind: "home" }) },
      { label: "내 플레이리스트", icon: <Icon n="library" size={20} />, run: () => navigateExplorer(store, { kind: "library" }) },
      { label: "휴지통", icon: <Icon n="trash" size={20} />, run: () => navigateExplorer(store, { kind: "recycle" }) },
      { label: "설정", icon: <AppTile n="settings" />, run: () => openSettings(store) },
    ]
      .filter((p) => has(p.label))
      .map((p) => ({ ...p, key: p.label, group: "위치" }));
    const lists: Hit[] = (playlists ?? [])
      .filter((p) => has(p.title, p.description))
      .slice(0, 6)
      .map((p) => ({ key: p.id, group: "플레이리스트", label: p.title, note: `${p.itemCount}개`, icon: <FolderIcon size={26} />, run: () => navigateExplorer(store, { kind: "playlist", id: p.id }) }));
    const videos: Hit[] = [];
    for (const [id, items] of all.byPlaylist) {
      const title = playlists?.find((p) => p.id === id)?.title;
      for (const it of items) {
        if (videos.length >= 12 || !has(it.title, it.channelTitle)) continue;
        videos.push({
          key: it.id,
          group: "동영상",
          label: it.title,
          note: title,
          icon: <Thumb src={it.thumbnail} unavailable={it.unavailable} rounded={4} showDuration={false} className="w-10" />,
          run: () => navigateExplorer(store, { kind: "playlist", id }, { search: it.title }),
        });
      }
    }
    const rest: Hit = { key: "all", group: "검색", label: `모든 플레이리스트에서 ‘${q.trim()}’ 찾기`, icon: <Icon n="search" size={20} />, run: () => navigateExplorer(store, { kind: "library" }, { search: q.trim() }) };
    return [...lists, ...videos, ...places, rest];
  }, [t, q, playlists, all.byPlaylist, store]);

  useEffect(() => setAt(0), [t]);
  useEffect(() => box.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" }), [at]);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    return () => {
      if (!document.activeElement || document.activeElement === document.body) from?.focus({ preventScroll: true });
    };
  }, []);

  const pick = (h?: Hit) => {
    if (!h) return;
    close();
    h.run();
  };

  return (
    <div className="spotlight-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div ref={box} className="spotlight glass" role="dialog" aria-label="검색">
        <label>
          <Icon n="search" size={22} />
          <input
            autoFocus
            role="combobox"
            aria-expanded={hits.length > 0}
            aria-controls="spot-list"
            aria-activedescendant={hits.length ? `spot-${at}` : undefined}
            aria-label="플레이리스트와 동영상 검색"
            placeholder="플레이리스트와 동영상 검색"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              e.stopPropagation();
              if (e.key === "Escape") return q ? setQ("") : close();
              if (e.metaKey && e.code === "KeyK") return e.preventDefault(), close();
              if (e.key === "Tab") return e.preventDefault();
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                if (hits.length) setAt((at + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
              }
              if (e.key === "Enter") pick(hits[at]);
            }}
          />
        </label>
        {hits.length > 0 && (
          <div id="spot-list" role="listbox" aria-label="검색 결과" className="scroll">
            {hits.map((h, i) => (
              <div key={`${h.group}${h.key}`} role="presentation">
                {h.group !== hits[i - 1]?.group && <h2 role="presentation">{h.group}</h2>}
                <div id={`spot-${i}`} role="option" aria-selected={i === at} onPointerMove={() => i !== at && setAt(i)} onClick={() => pick(h)}>
                  <span className="spot-icon">{h.icon}</span>
                  <span>{h.label}</span>
                  {h.note && <small>{h.note}</small>}
                </div>
              </div>
            ))}
            {all.loading && <p>동영상을 찾는 중… ({all.loaded}/{all.total})</p>}
          </div>
        )}
      </div>
    </div>
  );
}

export function Spotlight() {
  const [open, setOpen] = useAtom(spotlightAtom);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (!e.metaKey || e.shiftKey || e.altKey || e.ctrlKey || e.code !== "KeyK") return;
      e.preventDefault();
      setOpen((v) => !v);
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [setOpen]);
  return open ? <Panel close={() => setOpen(false)} /> : null;
}
