"use client";

import { useAtomValue } from "jotai";
import { Dialog, List, ListItem, RadioGroup, SearchField, Sheet } from "os-native-ui";
import { useMemo, useState } from "react";
import type { PlaylistInput } from "@/lib/backend/types";
import { extractVideoIds, formatDate, formatDuration, formatNumber, privacyLabel } from "@/lib/format";
import type { Privacy } from "@/lib/types";
import { useActions } from "@/mobile/actions";
import { hit, useLibrary } from "@/mobile/data";
import { layersAtom, type Layer, type LayerOf } from "@/mobile/layers";
import { focusFirst, LayerMenu, useLayer } from "@/mobile/overlays";
import { Thumb } from "@/mobile/Thumb";
import { Icon } from "./icons";

type P<T extends Layer["type"]> = { l: LayerOf<T> };

function Confirm({ l }: P<"confirm">) {
  const { close, modal } = useLayer(l);
  return (
    <Dialog
      {...modal}
      alert
      title={l.title}
      actions={[
        { role: "cancel", label: "취소" },
        { role: "confirm", label: l.ok, tone: l.danger ? "danger" : "accent", onSelect: () => close(true) },
      ]}
    >
      {l.message && <span className="pre">{l.message}</span>}
    </Dialog>
  );
}

function Choose({ l }: P<"choose">) {
  const { close, modal } = useLayer(l);
  return (
    <Dialog
      {...modal}
      dismissOnScrim
      title={l.title}
      actions={[...l.options.map((o) => ({ role: "other" as const, label: o.label, onSelect: () => close(o.value) })), { role: "cancel" as const, label: "취소" }]}
    >
      {l.message}
    </Dialog>
  );
}

const PRIVACY: [Privacy, string][] = [
  ["private", "나만 볼 수 있음"],
  ["unlisted", "링크가 있는 사람만"],
  ["public", "누구나 볼 수 있음"],
];

function Form({ l }: P<"form">) {
  const { close, modal } = useLayer(l);
  const [v, set] = useState<PlaylistInput>(l.initial);
  const ok = !!v.title.trim();
  return (
    <Sheet {...modal} size="large" title={l.title} closeLabel="닫기" confirm={{ label: l.ok, disabled: !ok }} onSubmit={() => ok && close({ ...v, title: v.title.trim() })}>
      <div className="group">
        <label className="cell">
          <input ref={focusFirst} placeholder="이름" aria-label="이름" maxLength={150} value={v.title} onChange={(e) => set({ ...v, title: e.target.value })} />
        </label>
        <label className="cell">
          <textarea placeholder="설명 (선택)" aria-label="설명" rows={3} value={v.description} onChange={(e) => set({ ...v, description: e.target.value })} />
        </label>
      </div>
      <RadioGroup
        className="radios"
        label="공개 범위"
        options={PRIVACY.map(([id, description]) => ({ value: id, label: privacyLabel(id), description }))}
        value={v.privacy}
        onValueChange={(privacy) => set({ ...v, privacy })}
      />
    </Sheet>
  );
}

function Urls({ l }: P<"urls">) {
  const { close, modal } = useLayer(l);
  const [text, setText] = useState("");
  const ids = useMemo(() => extractVideoIds(text), [text]);
  return (
    <Sheet {...modal} size="large" title="URL로 추가" closeLabel="닫기" confirm={{ label: "추가", disabled: !ids.length }} onSubmit={() => ids.length && close(ids)}>
      <div className="group">
        <label className="cell">
          <textarea ref={focusFirst} placeholder="YouTube 링크를 붙여넣으세요" aria-label="YouTube 링크" rows={7} inputMode="url" autoCapitalize="off" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      </div>
      <p className="note">{ids.length ? `'${l.target}'에 동영상 ${ids.length}개를 추가합니다.` : "링크가 여러 개면 줄을 바꿔 입력하세요. 쇼츠 링크도 됩니다."}</p>
    </Sheet>
  );
}

function Pick({ l }: P<"pick">) {
  const { close, modal } = useLayer(l);
  const { playlists } = useLibrary();
  const act = useActions();
  const [q, setQ] = useState("");
  const list = playlists.filter((p) => p.id !== l.excludeId && !p.readOnly && (!q.trim() || hit(q.trim(), p.title)));
  return (
    <Sheet
      {...modal}
      size="large"
      title={l.title}
      closeLabel="닫기"
      header={<SearchField label="플레이리스트 검색" clearLabel="지우기" placeholder="검색" value={q} onValueChange={setQ} />}
    >
      <List className="picks">
        <ListItem
          leading={
            <span className="thumb new">
              <Icon n="add" />
            </span>
          }
          label={<span className="tinted-text">새 플레이리스트</span>}
          onClick={async () => {
            const p = await act.newPlaylist();
            if (p) close(p.id);
          }}
        />
        {list.map((p) => (
          <ListItem key={p.id} leading={<Thumb src={p.thumbnail} />} label={p.title} description={`동영상 ${p.itemCount}개`} onClick={() => close(p.id)} />
        ))}
      </List>
    </Sheet>
  );
}

function Video({ l }: P<"video">) {
  const { modal } = useLayer(l);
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
    <Sheet {...modal} size="small" title="정보" closeLabel="닫기">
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

function Install({ l }: P<"install">) {
  const { modal } = useLayer(l);
  return (
    <Sheet {...modal} size="small" title="홈 화면에 추가" closeLabel="닫기">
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

const LIFT = 76;
/** 메뉴의 항목 높이와 여백으로 어림한 높이. 떠오른 항목과 메뉴가 함께 들어갈 자리를 잡는 데 쓴다 */
const menuHeight = (l: LayerOf<"menu">) => l.items.length * 44 + l.items.filter((m, i) => m.section && i > 0).length * 13 + 24;

/** 길게 눌러 연 메뉴. 뒤가 흐려지고 누른 항목이 떠오르며, 메뉴는 그 아래에 붙는다 */
function Preview({ l }: P<"menu">) {
  const [place] = useState(() => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const cs = getComputedStyle(document.documentElement);
    const inset = (name: string) => parseFloat(cs.getPropertyValue(name)) || 0;
    const top = inset("--sat-px") + 12;
    const bottom = H - inset("--sab-px") - 16;
    const a = l.anchor ?? new DOMRect(W / 2, H / 2, 0, 0);
    const width = Math.min(W - 32, 400);
    const need = LIFT + 12 + menuHeight(l);
    const left = Math.max(16, Math.min(W - width - 16, a.left));
    // 가로로 든 iPhone처럼 낮은 화면에서는 메뉴만 보인다
    if (bottom - top < need) return { lift: null, anchor: new DOMRect(left, top, 0, 0) };
    const y = Math.max(top, Math.min(bottom - need, a.top));
    return { lift: { left, top: y, width, height: LIFT }, anchor: new DOMRect(left, y, 0, LIFT + 4) };
  });
  return (
    // 길게 누른 손가락을 뗄 때 오는 mousedown이 메뉴의 초점을 빼앗지 않게 한다
    <div className="preview" data-closing={l.closing || undefined} onMouseDown={(e) => e.preventDefault()}>
      {place.lift && (
        <div className="lift" style={place.lift}>
          <Thumb src={l.thumb} />
          <span className="row-text">
            <span className="row-title two">{l.title}</span>
            <span className="row-sub">{l.subtitle}</span>
          </span>
        </div>
      )}
      <LayerMenu l={l} icon={icon} anchor={place.anchor} />
    </div>
  );
}

const icon = (n: Parameters<typeof Icon>[0]["n"]) => <Icon n={n} size={21} />;

function LayerView({ l }: { l: Layer }) {
  if (l.type === "confirm") return <Confirm l={l} />;
  if (l.type === "choose") return <Choose l={l} />;
  if (l.type === "form") return <Form l={l} />;
  if (l.type === "urls") return <Urls l={l} />;
  if (l.type === "pick") return <Pick l={l} />;
  if (l.type === "video") return <Video l={l} />;
  if (l.type === "install") return <Install l={l} />;
  return l.preview ? <Preview l={l} /> : <LayerMenu l={l} icon={icon} />;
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

const toastIcon = { info: "info", success: "checked", error: "warning" } as const;
export const kindIcon = (kind: keyof typeof toastIcon) => <Icon n={toastIcon[kind]} size={24} className={`kind-${kind}`} />;
