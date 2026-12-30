"use client";

import { useAtomValue } from "jotai";
import { Dialog, List, ListItem, RadioGroup, SearchField, Sheet, TextField } from "os-native-ui";
import { useMemo, useState } from "react";
import type { PlaylistInput } from "@/lib/backend/types";
import { extractVideoIds, formatDate, formatDuration, formatNumber, privacyLabel } from "@/lib/format";
import type { Privacy } from "@/lib/types";
import { useActions } from "@/mobile/actions";
import { BACK, useBack } from "@/mobile/back";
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
    <Dialog {...modal} title={l.title} className="choose" actions={[{ role: "cancel", label: "취소" }]}>
      {l.message}
      <List>
        {l.options.map((o) => (
          <ListItem key={o.value} label={o.label} onClick={() => close(o.value)} />
        ))}
      </List>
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
    // 좁은 화면에서는 전체 화면 대화 상자가 된다 (Material: full-screen dialog)
    <Sheet {...modal} size="full" title={l.title} closeLabel="닫기" confirm={{ label: l.ok, disabled: !ok }} onSubmit={() => ok && close({ ...v, title: v.title.trim() })}>
      <div className="form">
        <TextField ref={focusFirst} label="이름" maxLength={150} value={v.title} onValueChange={(title) => set({ ...v, title })} />
        <TextField multiline label="설명 (선택)" rows={3} value={v.description} onValueChange={(description) => set({ ...v, description })} />
        <RadioGroup
          label="공개 범위"
          options={PRIVACY.map(([id, description]) => ({ value: id, label: privacyLabel(id), description }))}
          value={v.privacy}
          onValueChange={(privacy) => set({ ...v, privacy })}
        />
      </div>
    </Sheet>
  );
}

function Urls({ l }: P<"urls">) {
  const { close, modal } = useLayer(l);
  const [text, setText] = useState("");
  const ids = useMemo(() => extractVideoIds(text), [text]);
  return (
    <Sheet
      {...modal}
      size="full"
      title="URL로 추가"
      closeLabel="닫기"
      confirm={{ label: ids.length ? `${ids.length}개 추가` : "추가", disabled: !ids.length }}
      onSubmit={() => ids.length && close(ids)}
    >
      <div className="form">
        <p className="hint">&lsquo;{l.target}&rsquo;에 넣을 YouTube 링크를 붙여넣으세요. 여러 개는 줄바꿈으로 나눕니다.</p>
        <TextField multiline ref={focusFirst} label="YouTube 링크" rows={7} inputMode="url" autoCapitalize="off" value={text} onValueChange={setText} />
        <p className="hint">{ids.length ? `동영상 ${ids.length}개를 찾았습니다.` : "youtube.com, youtu.be, 쇼츠 링크를 지원합니다."}</p>
      </div>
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
      size="small"
      className="flush"
      title={l.title}
      closeLabel="닫기"
      header={playlists.length > 8 && <SearchField label="플레이리스트 검색" clearLabel="지우기" placeholder="플레이리스트 검색" value={q} onValueChange={setQ} />}
    >
      <List>
        <ListItem
          leading={
            <span className="thumb new">
              <Icon n="add" />
            </span>
          }
          label="새 플레이리스트"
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
    <Sheet {...modal} size="small" title="동영상 정보" closeLabel="닫기">
      <Thumb src={it.thumbnail} off={it.unavailable} className="wide" />
      <h2 className="video-title">{it.title}</h2>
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
    </Sheet>
  );
}

/** 누른 단추가 없으면(길게 누르기, 행의 더 보기) 시트로 뜬다 */
function MenuSheet({ l }: P<"menu">) {
  const { modal } = useLayer(l);
  return (
    <Sheet
      {...modal}
      size="small"
      className="flush"
      closeLabel="닫기"
      title={
        <span className="menu-head">
          <Thumb src={l.thumb} />
          <span className="row-text">
            <span className="row-title">{l.title}</span>
            <span className="row-sub">{l.subtitle}</span>
          </span>
        </span>
      }
    >
      <List className="menu-items">
        {l.items.map((m, i) => (
          <ListItem
            key={i}
            data-section={(m.section && i > 0) || undefined}
            leading={m.checked !== undefined ? <span className="ic">{m.checked && <Icon n="check" />}</span> : m.icon && <Icon n={m.icon} />}
            label={m.label}
            tone={m.danger ? "danger" : undefined}
            disabled={m.disabled}
            onClick={() => {
              modal.onOpenChange(false);
              m.run();
            }}
          />
        ))}
      </List>
    </Sheet>
  );
}

function LayerView({ l }: { l: Layer }) {
  const { close } = useLayer(l);
  useBack(!l.closing, BACK.layer, () => close());
  if (l.type === "confirm") return <Confirm l={l} />;
  if (l.type === "choose") return <Choose l={l} />;
  if (l.type === "form") return <Form l={l} />;
  if (l.type === "urls") return <Urls l={l} />;
  if (l.type === "pick") return <Pick l={l} />;
  if (l.type === "video") return <Video l={l} />;
  if (l.type === "menu") return l.anchor ? <LayerMenu l={l} icon={(n) => <Icon n={n} />} /> : <MenuSheet l={l} />;
  return null;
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
