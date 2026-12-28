"use client";

import { useAtomValue, useSetAtom, useStore } from "jotai";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PlaylistInput } from "@/lib/backend/types";
import { extractVideoIds, formatDate, formatDuration, formatNumber, privacyLabel } from "@/lib/format";
import type { Privacy } from "@/lib/types";
import { useActions } from "@/mobile/actions";
import { hit, useLibrary } from "@/mobile/data";
import { useSheetDrag } from "@/mobile/gestures";
import { closeLayer, layersAtom, type Layer, type LayerOf } from "@/mobile/layers";
import { Thumb } from "@/mobile/Thumb";
import { progressAtom, toastsAtom } from "@/store/atoms";
import { Icon } from "./icons";
import { Spinner } from "./Screen";

type P<T extends Layer["type"]> = { l: LayerOf<T>; close: (v?: unknown) => void };

function Sheet({
  title,
  close,
  onOk,
  okEnabled = true,
  tall,
  children,
}: {
  title: string;
  close: () => void;
  onOk?: () => void;
  okEnabled?: boolean;
  tall?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  useSheetDrag(ref, close);
  return (
    <form
      ref={ref}
      className="sheet"
      data-tall={tall || undefined}
      role="dialog"
      aria-modal
      aria-label={title}
      onSubmit={(e) => {
        e.preventDefault();
        if (okEnabled) onOk?.();
      }}
    >
      <span className="grip" />
      <header>
        <button type="button" className="glass round" aria-label="닫기" onClick={close}>
          <Icon n="close" size={18} />
        </button>
        <h2>{title}</h2>
        {onOk ? (
          <button className="glass round tinted" aria-label="완료" disabled={!okEnabled}>
            <Icon n="check" size={20} />
          </button>
        ) : (
          <span className="round" />
        )}
      </header>
      <div className="sheet-body">{children}</div>
    </form>
  );
}

function Alert({ l, close }: P<"confirm">) {
  return (
    <div className="glass alert" role="alertdialog" aria-modal aria-label={l.title}>
      <h2>{l.title}</h2>
      {l.message && <p>{l.message}</p>}
      <div>
        <button className="btn gray" onClick={() => close()}>
          취소
        </button>
        <button className={`btn ${l.danger ? "red" : "tint"}`} onClick={() => close(true)}>
          {l.ok}
        </button>
      </div>
    </div>
  );
}

function ActionSheet({ l, close }: P<"choose">) {
  return (
    <div className="glass alert stack-btns" role="alertdialog" aria-modal aria-label={l.title}>
      <h2>{l.title}</h2>
      {l.message && <p>{l.message}</p>}
      <div>
        {l.options.map((o) => (
          <button key={o.value} className="btn gray" onClick={() => close(o.value)}>
            {o.label}
          </button>
        ))}
        <button className="btn plain" onClick={() => close()}>
          취소
        </button>
      </div>
    </div>
  );
}

const PRIVACY: [Privacy, string][] = [
  ["private", "나만 볼 수 있음"],
  ["unlisted", "링크가 있는 사람만"],
  ["public", "누구나 볼 수 있음"],
];

function Form({ l, close }: P<"form">) {
  const [v, set] = useState<PlaylistInput>(l.initial);
  const ok = !!v.title.trim();
  return (
    <Sheet title={l.title} tall close={() => close()} okEnabled={ok} onOk={() => close({ ...v, title: v.title.trim() })}>
      <div className="group">
        <label className="cell">
          <input autoFocus placeholder="이름" aria-label="이름" maxLength={150} value={v.title} onChange={(e) => set({ ...v, title: e.target.value })} />
        </label>
        <label className="cell">
          <textarea placeholder="설명 (선택)" aria-label="설명" rows={3} value={v.description} onChange={(e) => set({ ...v, description: e.target.value })} />
        </label>
      </div>
      <h3 className="group-title">공개 범위</h3>
      <div className="group" role="radiogroup" aria-label="공개 범위">
        {PRIVACY.map(([id, desc]) => (
          <button type="button" key={id} className="cell" role="radio" aria-checked={v.privacy === id} onClick={() => set({ ...v, privacy: id })}>
            <span className="row-text">
              {privacyLabel(id)}
              <small>{desc}</small>
            </span>
            {v.privacy === id && <Icon n="check" size={20} className="tinted-text" />}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function Urls({ l, close }: P<"urls">) {
  const [text, setText] = useState("");
  const ids = useMemo(() => extractVideoIds(text), [text]);
  return (
    <Sheet title="URL로 추가" tall close={() => close()} okEnabled={!!ids.length} onOk={() => close(ids)}>
      <div className="group">
        <label className="cell">
          <textarea autoFocus placeholder="YouTube 링크를 붙여넣으세요" aria-label="YouTube 링크" rows={7} inputMode="url" autoCapitalize="off" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      </div>
      <p className="note">{ids.length ? `'${l.target}'에 동영상 ${ids.length}개를 추가합니다.` : "링크가 여러 개면 줄을 바꿔 입력하세요. 쇼츠 링크도 됩니다."}</p>
    </Sheet>
  );
}

function Pick({ l, close }: P<"pick">) {
  const { playlists } = useLibrary();
  const act = useActions();
  const [q, setQ] = useState("");
  const list = playlists.filter((p) => p.id !== l.excludeId && !p.readOnly && (!q.trim() || hit(q.trim(), p.title)));
  return (
    <Sheet title={l.title} tall close={() => close()}>
      <label className="searchfield">
        <Icon n="search" size={18} />
        <input type="search" placeholder="검색" aria-label="플레이리스트 검색" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="list">
        <button
          type="button"
          className="row"
          onClick={async () => {
            const p = await act.newPlaylist();
            if (p) close(p.id);
          }}
        >
          <span className="thumb new">
            <Icon n="add" />
          </span>
          <span className="row-text tinted-text">새 플레이리스트</span>
        </button>
        {list.map((p) => (
          <button type="button" key={p.id} className="row" onClick={() => close(p.id)}>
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
    <Sheet title="정보" close={() => close()}>
      <Thumb src={it.thumbnail} off={it.unavailable} className="wide" />
      <h3 className="video-title">{it.title}</h3>
      <div className="group">
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="cell">
              <span>{k}</span>
              <small>{v}</small>
            </div>
          ))}
      </div>
    </Sheet>
  );
}

function Install({ close }: { close: () => void }) {
  return (
    <Sheet title="홈 화면에 추가" close={close}>
      <p className="note">홈 화면에 추가하면 주소 표시줄 없이 전체 화면 앱으로 열립니다.</p>
      <div className="group">
        <div className="cell">
          <Icon n="share" />
          <span>
            Safari의 <b>공유</b> 버튼을 탭합니다.
          </span>
        </div>
        <div className="cell">
          <Icon n="add" />
          <span>
            <b>홈 화면에 추가</b>를 선택합니다.
          </span>
        </div>
        <div className="cell">
          <Icon n="check" />
          <span>
            <b>웹 앱으로 열기</b>를 켠 채 <b>추가</b>를 탭합니다.
          </span>
        </div>
      </div>
    </Sheet>
  );
}

/** 누른 자리에서 물방울처럼 펼쳐지는 메뉴. 길게 눌러 열면 그 항목이 떠오른다 */
function Menu({ l, close }: P<"menu">) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ menu: React.CSSProperties; lift?: React.CSSProperties }>({ menu: { visibility: "hidden" } });
  useLayoutEffect(() => {
    const el = ref.current!;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const cs = getComputedStyle(el.parentElement!);
    const minY = parseFloat(cs.paddingTop) + 12;
    const maxY = H - parseFloat(cs.paddingBottom) - 16;
    const w = el.offsetWidth;
    const h = Math.min(el.offsetHeight, maxY - minY);
    const a = l.anchor ?? new DOMRect(W / 2, H / 2, 0, 0);
    if (l.preview) {
      const ph = 76;
      const pw = Math.min(W - 32, 400);
      const px = Math.max(16, Math.min(W - pw - 16, a.left));
      const py = Math.max(minY, Math.min(maxY - h - 12 - ph, a.top));
      const short = maxY - minY < h + ph + 12;
      setPos({
        lift: short ? { display: "none" } : { left: px, top: py, width: pw, height: ph },
        menu: { left: px, top: short ? minY : py + ph + 12, transformOrigin: "20% 0" },
      });
      return;
    }
    const left = Math.max(12, Math.min(W - w - 12, a.right > W / 2 ? a.right - w : a.left));
    const down = a.bottom + 8 + h <= maxY || a.top - h - 8 < minY;
    setPos({
      menu: {
        left,
        top: Math.max(minY, Math.min(maxY - h, down ? a.bottom + 8 : a.top - h - 8)),
        transformOrigin: `${a.left + a.width / 2 - left}px ${down ? "0" : "100%"}`,
      },
    });
  }, [l.anchor, l.preview]);
  return (
    <>
      {l.preview && (
        <div className="lift" style={pos.lift}>
          <Thumb src={l.thumb} />
          <span className="row-text">
            <span className="row-title two">{l.title}</span>
            <span className="row-sub">{l.subtitle}</span>
          </span>
        </div>
      )}
      <div ref={ref} className="glass menu" role="menu" style={pos.menu}>
        {l.items.map((m, i) => (
          <button
            key={i}
            role="menuitem"
            disabled={m.disabled}
            data-danger={m.danger || undefined}
            data-section={(m.section && i > 0) || undefined}
            onClick={() => {
              close();
              m.run();
            }}
          >
            <span className="ic">{m.checked !== undefined ? m.checked && <Icon n="check" size={18} /> : m.icon && <Icon n={m.icon} size={21} />}</span>
            {m.label}
          </button>
        ))}
      </div>
    </>
  );
}

function LayerView({ l }: { l: Layer }) {
  const store = useStore();
  const close = (v?: unknown) => closeLayer(store, l.id, v);
  return (
    <div className="layer" data-type={l.type} data-preview={(l.type === "menu" && l.preview) || undefined} data-closing={l.closing || undefined}>
      <div className="scrim" onClick={() => l.type !== "confirm" && close()} />
      {l.type === "confirm" && <Alert l={l} close={close} />}
      {l.type === "choose" && <ActionSheet l={l} close={close} />}
      {l.type === "form" && <Form l={l} close={close} />}
      {l.type === "urls" && <Urls l={l} close={close} />}
      {l.type === "pick" && <Pick l={l} close={close} />}
      {l.type === "video" && <Video l={l} close={close} />}
      {l.type === "install" && <Install close={() => close()} />}
      {l.type === "menu" && <Menu l={l} close={close} />}
    </div>
  );
}

export function Layers() {
  const layers = useAtomValue(layersAtom);
  return (
    <>
      {layers.map((l) => (
        <LayerView key={l.id} l={l} />
      ))}
    </>
  );
}

export function Toasts() {
  const toasts = useAtomValue(toastsAtom);
  const setToasts = useSetAtom(toastsAtom);
  const progress = useAtomValue(progressAtom);
  const setProgress = useSetAtom(progressAtom);
  const t = toasts[toasts.length - 1];
  const drop = () => setToasts((l) => l.filter((x) => x.id !== t.id));
  return (
    <div className="toasts" aria-live="polite">
      {progress ? (
        <div key="progress" className="glass toast">
          <Spinner />
          <span className="row-text">
            {progress.title}
            <small>
              {progress.total > 1 ? `${progress.done} / ${progress.total}` : progress.detail}
            </small>
          </span>
          <button disabled={progress.cancelled} onClick={() => setProgress({ ...progress, cancelled: true })}>
            취소
          </button>
        </div>
      ) : (
        t && (
          <div key={t.id} className="glass toast" onClick={drop}>
            <Icon n={t.kind === "error" ? "warning" : t.kind === "success" ? "checked" : "info"} size={24} className={`kind-${t.kind ?? "info"}`} />
            <span className="row-text">
              {t.title}
              {t.message && <small>{t.message}</small>}
            </span>
            {t.action && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  drop();
                  t.action!.run();
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}
