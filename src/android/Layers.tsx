"use client";

import { useAtomValue, useSetAtom, useStore } from "jotai";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PlaylistInput } from "@/lib/backend/types";
import { extractVideoIds, formatDate, formatDuration, formatNumber, privacyLabel } from "@/lib/format";
import type { Privacy } from "@/lib/types";
import { useActions } from "@/mobile/actions";
import { BACK, useBack } from "@/mobile/back";
import { hit, useLibrary } from "@/mobile/data";
import { useSheetDrag } from "@/mobile/gestures";
import { closeLayer, layersAtom, type Layer, type LayerOf } from "@/mobile/layers";
import { Thumb } from "@/mobile/Thumb";
import { progressAtom, toastsAtom } from "@/store/atoms";
import { Icon } from "./icons";
import { IconButton } from "./Screen";

type P<T extends Layer["type"]> = { l: LayerOf<T>; close: (v?: unknown) => void; wide: boolean };

function Dialog({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="dialog" role="alertdialog" aria-modal aria-label={label}>
      {children}
    </div>
  );
}

function Sheet({ children, close, label }: { children: ReactNode; close: () => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useSheetDrag(ref, close);
  return (
    <div ref={ref} className="sheet" role="dialog" aria-modal aria-label={label}>
      <span className="sheet-grip" />
      {children}
    </div>
  );
}

function Confirm({ l, close }: P<"confirm">) {
  return (
    <Dialog label={l.title}>
      <h2>{l.title}</h2>
      {l.message && <p>{l.message}</p>}
      <div className="dialog-btns">
        <button className="btn text r" onClick={() => close()}>
          취소
        </button>
        <button className="btn text r" data-danger={l.danger || undefined} onClick={() => close(true)}>
          {l.ok}
        </button>
      </div>
    </Dialog>
  );
}

function Choose({ l, close }: P<"choose">) {
  return (
    <Dialog label={l.title}>
      <h2>{l.title}</h2>
      {l.message && <p>{l.message}</p>}
      <div className="dialog-list">
        {l.options.map((o) => (
          <button key={o.value} className="r" onClick={() => close(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      <div className="dialog-btns">
        <button className="btn text r" onClick={() => close()}>
          취소
        </button>
      </div>
    </Dialog>
  );
}

/** 좁은 화면에서는 전체 화면 대화 상자 (Material: full-screen dialog) */
function FullDialog({ title, ok, okEnabled, onOk, close, children }: { title: string; ok: string; okEnabled: boolean; onOk: () => void; close: () => void; children: ReactNode }) {
  return (
    <form
      className="full"
      role="dialog"
      aria-modal
      aria-label={title}
      onSubmit={(e) => {
        e.preventDefault();
        if (okEnabled) onOk();
      }}
    >
      <header className="bar">
        <button type="button" className="icon-btn r" aria-label="닫기" onClick={close}>
          <Icon n="close" />
        </button>
        <h1 className="bar-title">{title}</h1>
        <button className="btn text r" disabled={!okEnabled}>
          {ok}
        </button>
      </header>
      <div className="full-body">{children}</div>
    </form>
  );
}

const PRIVACY: [Privacy, string][] = [
  ["private", "나만 볼 수 있음"],
  ["unlisted", "링크가 있는 사람만"],
  ["public", "누구나 볼 수 있음"],
];

function Form({ l, close }: P<"form">) {
  const [v, set] = useState<PlaylistInput>(l.initial);
  return (
    <FullDialog title={l.title} ok={l.ok} okEnabled={!!v.title.trim()} onOk={() => close({ ...v, title: v.title.trim() })} close={() => close()}>
      <label className="field">
        <input placeholder=" " autoFocus maxLength={150} value={v.title} onChange={(e) => set({ ...v, title: e.target.value })} />
        <span>이름</span>
      </label>
      <label className="field">
        <textarea placeholder=" " rows={3} value={v.description} onChange={(e) => set({ ...v, description: e.target.value })} />
        <span>설명 (선택)</span>
      </label>
      <fieldset>
        <legend>공개 범위</legend>
        {PRIVACY.map(([id, desc]) => (
          <label key={id} className="radio r">
            <input type="radio" name="privacy" checked={v.privacy === id} onChange={() => set({ ...v, privacy: id })} />
            <span className="row-text">
              {privacyLabel(id)}
              <small>{desc}</small>
            </span>
          </label>
        ))}
      </fieldset>
    </FullDialog>
  );
}

function Urls({ l, close }: P<"urls">) {
  const [text, setText] = useState("");
  const ids = useMemo(() => extractVideoIds(text), [text]);
  return (
    <FullDialog title="URL로 추가" ok={ids.length ? `${ids.length}개 추가` : "추가"} okEnabled={!!ids.length} onOk={() => close(ids)} close={() => close()}>
      <p className="hint">&lsquo;{l.target}&rsquo;에 넣을 YouTube 링크를 붙여넣으세요. 여러 개는 줄바꿈으로 나눕니다.</p>
      <label className="field">
        <textarea placeholder=" " autoFocus rows={7} inputMode="url" autoCapitalize="off" value={text} onChange={(e) => setText(e.target.value)} />
        <span>YouTube 링크</span>
      </label>
      <p className="hint">{ids.length ? `동영상 ${ids.length}개를 찾았습니다.` : "youtube.com, youtu.be, 쇼츠 링크를 지원합니다."}</p>
    </FullDialog>
  );
}

function Pick({ l, close }: P<"pick">) {
  const { playlists } = useLibrary();
  const act = useActions();
  const [q, setQ] = useState("");
  const list = playlists.filter((p) => p.id !== l.excludeId && !p.readOnly && (!q.trim() || hit(q.trim(), p.title)));
  return (
    <Sheet close={() => close()} label={l.title}>
      <h2>{l.title}</h2>
      {playlists.length > 8 && (
        <label className="search">
          <Icon n="search" />
          <input type="search" placeholder="플레이리스트 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      )}
      <div className="sheet-scroll">
        <button
          className="row r"
          onClick={async () => {
            const p = await act.newPlaylist();
            if (p) close(p.id);
          }}
        >
          <span className="thumb new">
            <Icon n="add" />
          </span>
          <span className="row-text">새 플레이리스트</span>
        </button>
        {list.map((p) => (
          <button key={p.id} className="row r" onClick={() => close(p.id)}>
            <Thumb src={p.thumbnail} />
            <span className="row-text">
              <span className="row-title">{p.title}</span>
              <span className="row-sub">동영상 {p.itemCount}개</span>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function Video({ l, close }: P<"video">) {
  const it = l.item;
  const rows: [string, string][] = [
    ["채널", it.channelTitle],
    ["길이", formatDuration(it.durationSec)],
    ["조회수", it.viewCount !== undefined ? `${formatNumber(it.viewCount)}회` : ""],
    ["좋아요", it.likeCount !== undefined ? `${formatNumber(it.likeCount)}개` : ""],
    ["게시 날짜", formatDate(it.videoPublishedAt)],
    ["추가한 날짜", formatDate(it.addedAt)],
    ["위치", l.playlistTitle ? `${l.playlistTitle} · ${it.position + 1}번째` : ""],
  ];
  return (
    <Sheet close={() => close()} label="동영상 정보">
      <div className="sheet-scroll">
        <Thumb src={it.thumbnail} off={it.unavailable} className="wide" />
        <h2>{it.title}</h2>
        <dl>
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
      </div>
    </Sheet>
  );
}

function Menu({ l, close, wide }: P<"menu">) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<React.CSSProperties>({ visibility: "hidden" });
  const asSheet = !l.anchor;
  useLayoutEffect(() => {
    if (!l.anchor || !ref.current) return;
    const { offsetWidth: w, offsetHeight: h } = ref.current;
    const a = l.anchor;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const left = Math.max(8, Math.min(W - w - 8, a.left + w > W - 8 ? a.right - w : a.left));
    const below = a.bottom + 4 + h < H - 24;
    const top = Math.max(8, Math.min(H - h - 24, below ? a.bottom + 4 : a.top - h - 4));
    setPos({ left, top, transformOrigin: `${a.left + a.width / 2 - left}px ${below ? "0" : "100%"}` });
  }, [l.anchor]);
  const items = l.items.map((m, i) => (
    <button
      key={i}
      role="menuitem"
      className="r"
      disabled={m.disabled}
      data-danger={m.danger || undefined}
      data-section={(m.section && i > 0) || undefined}
      onClick={() => {
        close();
        m.run();
      }}
    >
      {m.checked !== undefined ? <span className="ic">{m.checked && <Icon n="check" />}</span> : m.icon && <Icon n={m.icon} />}
      <span>{m.label}</span>
    </button>
  ));
  if (asSheet)
    return (
      <Sheet close={() => close()} label={l.title ?? "메뉴"}>
        <div className="row sheet-head">
          <Thumb src={l.thumb} />
          <span className="row-text">
            <span className="row-title">{l.title}</span>
            <span className="row-sub">{l.subtitle}</span>
          </span>
        </div>
        <div className="sheet-scroll menu-items" role="menu">
          {items}
        </div>
      </Sheet>
    );
  return (
    <div ref={ref} className="menu menu-items" role="menu" style={pos} data-wide={wide || undefined}>
      {items}
    </div>
  );
}

function LayerView({ l, wide }: { l: Layer; wide: boolean }) {
  const store = useStore();
  const close = (v?: unknown) => closeLayer(store, l.id, v);
  useBack(!l.closing, BACK.layer, () => close());
  const p = { close, wide };
  return (
    <div className="layer" data-type={l.type} data-closing={l.closing || undefined} data-anchored={(l.type === "menu" && !!l.anchor) || undefined}>
      <div className="scrim" onClick={() => close()} />
      {l.type === "confirm" && <Confirm l={l} {...p} />}
      {l.type === "choose" && <Choose l={l} {...p} />}
      {l.type === "form" && <Form l={l} {...p} />}
      {l.type === "urls" && <Urls l={l} {...p} />}
      {l.type === "pick" && <Pick l={l} {...p} />}
      {l.type === "video" && <Video l={l} {...p} />}
      {l.type === "menu" && <Menu l={l} {...p} />}
    </div>
  );
}

export function Layers({ wide }: { wide: boolean }) {
  const layers = useAtomValue(layersAtom);
  return (
    <>
      {layers.map((l) => (
        <LayerView key={l.id} l={l} wide={wide} />
      ))}
    </>
  );
}

export function Snackbars() {
  const toasts = useAtomValue(toastsAtom);
  const setToasts = useSetAtom(toastsAtom);
  const progress = useAtomValue(progressAtom);
  const setProgress = useSetAtom(progressAtom);
  const t = toasts[toasts.length - 1];
  return (
    <div className="snacks" aria-live="polite">
      {progress ? (
        <div className="snack" key="progress">
          <span className="row-text">
            {progress.title}
            <small>{progress.detail}</small>
          </span>
          <button className="r" disabled={progress.cancelled} onClick={() => setProgress({ ...progress, cancelled: true })}>
            취소
          </button>
          <i style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
        </div>
      ) : (
        t && (
          <div className="snack" key={t.id} data-error={t.kind === "error" || undefined}>
            <span className="row-text">
              {t.title}
              {t.message && <small>{t.message}</small>}
            </span>
            {t.action ? (
              <button
                className="r"
                onClick={() => {
                  setToasts((l) => l.filter((x) => x.id !== t.id));
                  t.action!.run();
                }}
              >
                {t.action.label}
              </button>
            ) : (
              <IconButton n="close" label="닫기" onClick={() => setToasts((l) => l.filter((x) => x.id !== t.id))} />
            )}
          </div>
        )
      )}
    </div>
  );
}
