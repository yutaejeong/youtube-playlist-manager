"use client";

import {
  Add16Regular,
  ArrowRepeatAll20Regular,
  Copy16Regular,
  DocumentCopy20Regular,
  Open16Regular,
  Search16Regular,
  SkipForwardTab20Regular,
} from "@fluentui/react-icons";
import { useMemo, useState } from "react";
import {
  extractVideoIds,
  formatDate,
  formatDuration,
  formatNumber,
  formatTotalDuration,
  playlistUrl,
  privacyLabel,
  videoUrl,
} from "@/lib/format";
import type { Playlist, PlaylistItem, Privacy } from "@/lib/types";
import { DAILY_QUOTA } from "@/lib/quota";
import type { PlaylistInput } from "@/lib/backend/types";
import { useAtom } from "jotai";
import { settingsAtom } from "@/store/atoms";
import { AppIcon, FolderIcon, Thumb } from "../icons";
import { Dialog } from "../shell/Dialog";

function PrivacyPicker({ value, onChange }: { value: Privacy; onChange: (p: Privacy) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      {(["private", "unlisted", "public"] as Privacy[]).map((p) => (
        <label key={p} className="flex items-center gap-2 text-[13px]">
          <input type="radio" name="privacy" checked={value === p} onChange={() => onChange(p)} />
          <span>{privacyLabel(p)}</span>
          <span className="text-[12px] text-fg3">
            {p === "private" ? "나만 볼 수 있음" : p === "unlisted" ? "링크가 있는 사람만" : "누구나 검색하고 볼 수 있음"}
          </span>
        </label>
      ))}
    </div>
  );
}

export function NewPlaylistDialog({
  close,
  defaultTitle = "새 플레이리스트",
}: {
  close: (v?: PlaylistInput) => void;
  defaultTitle?: string;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState("");
  const [privacy, setPrivacy] = useState<Privacy>("private");
  const ok = title.trim().length > 0 && title.length <= 150;
  return (
    <Dialog
      title="새 플레이리스트"
      icon={<FolderIcon size={28} />}
      onClose={() => close()}
      footer={
        <>
          <button className="btn btn-accent" disabled={!ok} onClick={() => close({ title: title.trim(), description, privacy })}>
            만들기
          </button>
          <button className="btn" onClick={() => close()}>
            취소
          </button>
        </>
      }
    >
      <label className="mb-1 block text-[12px] text-fg2">이름</label>
      <input
        className="input"
        value={title}
        maxLength={150}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && ok && close({ title: title.trim(), description, privacy })}
      />
      <label className="mb-1 mt-4 block text-[12px] text-fg2">설명 (선택)</label>
      <textarea className="input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="mb-1.5 mt-4 text-[12px] text-fg2">공개 범위</div>
      <PrivacyPicker value={privacy} onChange={setPrivacy} />
    </Dialog>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="py-1 text-fg2">{label}</dt>
      <dd className="min-w-0 break-words py-1">{children}</dd>
    </>
  );
}

function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="inline-flex max-w-full items-center gap-1">
      <span className="truncate font-mono text-[12px]">{text}</span>
      <button
        className="icon-btn !h-6 !w-6 shrink-0"
        title="복사"
        onClick={() => {
          navigator.clipboard?.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        }}
      >
        {done ? <span className="text-[11px] text-success">✓</span> : <Copy16Regular />}
      </button>
    </span>
  );
}

export function PlaylistPropertiesDialog({
  playlist,
  items,
  close,
}: {
  playlist: Playlist;
  items?: PlaylistItem[];
  close: (v?: PlaylistInput) => void;
}) {
  const [title, setTitle] = useState(playlist.title);
  const [description, setDescription] = useState(playlist.description);
  const [privacy, setPrivacy] = useState<Privacy>(playlist.privacy);
  const ro = !!playlist.readOnly;
  const dirty = title !== playlist.title || description !== playlist.description || privacy !== playlist.privacy;
  const total = items?.reduce((s, i) => s + (i.durationSec ?? 0), 0);
  const unavailable = items?.filter((i) => i.unavailable).length ?? 0;
  const channels = items ? new Set(items.map((i) => i.channelTitle).filter(Boolean)).size : undefined;
  return (
    <Dialog
      title={`${playlist.title} 속성`}
      onClose={() => close()}
      width={520}
      footer={
        <>
          <button
            className="btn btn-accent"
            disabled={ro || !title.trim()}
            onClick={() => close(dirty ? { title: title.trim(), description, privacy } : undefined)}
          >
            확인
          </button>
          <button className="btn" onClick={() => close()}>
            취소
          </button>
        </>
      }
    >
      <div className="flex items-center gap-4 border-b border-[var(--stroke)] pb-4">
        <FolderIcon size={56} thumb={playlist.thumbnail} special={playlist.special} readOnly={playlist.readOnly} />
        <input className="input flex-1" value={title} disabled={ro} maxLength={150} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <dl className="grid grid-cols-[110px_1fr] gap-x-3 border-b border-[var(--stroke)] py-3 text-[13px]">
        <Row label="종류">{playlist.special === "likes" ? "좋아요 목록 (읽기 전용)" : ro ? "다른 채널의 플레이리스트 (읽기 전용)" : "플레이리스트"}</Row>
        <Row label="소유자">{playlist.channelTitle || "-"}</Row>
        <Row label="동영상">{formatNumber(playlist.itemCount)}개{unavailable ? ` (사용 불가 ${unavailable}개)` : ""}</Row>
        {total !== undefined && <Row label="총 재생 시간">{formatTotalDuration(total)} ({formatDuration(total)})</Row>}
        {channels !== undefined && <Row label="채널 수">{channels}개</Row>}
        <Row label="만든 날짜">{formatDate(playlist.publishedAt)}</Row>
      </dl>
      <dl className="grid grid-cols-[110px_1fr] gap-x-3 border-b border-[var(--stroke)] py-3 text-[13px]">
        <Row label="ID">
          <CopyText text={playlist.id} />
        </Row>
        <Row label="링크">
          <a className="inline-flex items-center gap-1 text-accent hover:underline" href={playlistUrl(playlist.id)} target="_blank" rel="noreferrer">
            YouTube에서 열기 <Open16Regular />
          </a>
        </Row>
      </dl>
      <div className="pt-3">
        <div className="mb-1.5 text-[12px] text-fg2">설명</div>
        <textarea className="input" rows={3} disabled={ro} value={description} onChange={(e) => setDescription(e.target.value)} />
        <div className="mb-1.5 mt-4 text-[12px] text-fg2">공개 범위</div>
        {ro ? <div>{privacyLabel(playlist.privacy)}</div> : <PrivacyPicker value={privacy} onChange={setPrivacy} />}
      </div>
    </Dialog>
  );
}

export function VideoPropertiesDialog({
  item,
  playlistTitle,
  close,
}: {
  item: PlaylistItem;
  playlistTitle?: string;
  close: () => void;
}) {
  return (
    <Dialog
      title="동영상 속성"
      onClose={close}
      width={520}
      footer={
        <button className="btn btn-accent" onClick={close}>
          확인
        </button>
      }
    >
      <div className="flex gap-4 border-b border-[var(--stroke)] pb-4">
        <Thumb src={item.thumbnail} duration={item.durationSec} unavailable={item.unavailable} className="w-[160px]" rounded={6} />
        <div className="min-w-0">
          <div className="text-[14px] font-semibold leading-5">{item.title}</div>
          <div className="mt-1 text-fg2">{item.channelTitle}</div>
        </div>
      </div>
      <dl className="grid grid-cols-[110px_1fr] gap-x-3 py-3 text-[13px]">
        <Row label="길이">{item.unavailable ? "사용할 수 없음" : formatDuration(item.durationSec) || "-"}</Row>
        <Row label="조회수">{item.viewCount !== undefined ? `${formatNumber(item.viewCount)}회` : "-"}</Row>
        <Row label="좋아요">{item.likeCount !== undefined ? `${formatNumber(item.likeCount)}개` : "-"}</Row>
        <Row label="게시 날짜">{formatDate(item.videoPublishedAt) || "-"}</Row>
        <Row label="위치">
          {playlistTitle} · {item.position + 1}번째
        </Row>
        <Row label="추가한 날짜">{formatDate(item.addedAt)}</Row>
        <Row label="동영상 ID">
          <CopyText text={item.videoId} />
        </Row>
        <Row label="링크">
          <a className="inline-flex items-center gap-1 text-accent hover:underline" href={videoUrl(item.videoId, item.playlistId)} target="_blank" rel="noreferrer">
            YouTube에서 열기 <Open16Regular />
          </a>
        </Row>
      </dl>
    </Dialog>
  );
}

export function PickPlaylistDialog({
  title,
  okLabel,
  playlists,
  excludeId,
  close,
  onCreate,
}: {
  title: string;
  okLabel: string;
  playlists: Playlist[];
  excludeId?: string;
  onCreate: () => Promise<Playlist | null>;
  close: (v?: string) => void;
}) {
  const [q, setQ] = useState("");
  const [list, setList] = useState(playlists);
  const [sel, setSel] = useState<string | null>(null);
  const filtered = list.filter((p) => p.id !== excludeId && !p.readOnly && p.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <Dialog
      title={title}
      onClose={() => close()}
      width={480}
      footer={
        <>
          <button className="btn btn-accent" disabled={!sel} onClick={() => close(sel!)}>
            {okLabel}
          </button>
          <button className="btn" onClick={() => close()}>
            취소
          </button>
        </>
      }
    >
      <div className="mb-2 text-[13px] text-fg2">항목을 넣을 플레이리스트를 선택하세요.</div>
      <div className="relative mb-2">
        <Search16Regular className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg3" />
        <input className="input !pl-8" placeholder="플레이리스트 검색" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="scroll h-[300px] rounded-[4px] border border-[var(--stroke)] bg-[var(--surface)] p-1">
        {filtered.map((p) => (
          <button
            key={p.id}
            className={`flex w-full items-center gap-2.5 rounded-[4px] px-2 py-1.5 text-left hover:bg-[var(--hover)] ${sel === p.id ? "row-sel" : ""}`}
            onClick={() => setSel(p.id)}
            onDoubleClick={() => close(p.id)}
          >
            <FolderIcon size={24} />
            <span className="flex-1 truncate">{p.title}</span>
            <span className="text-[12px] text-fg3">{p.itemCount}개</span>
          </button>
        ))}
        {filtered.length === 0 && <div className="p-6 text-center text-fg3">플레이리스트가 없습니다.</div>}
      </div>
      <button
        className="tool mt-2 text-accent"
        onClick={async () => {
          const p = await onCreate();
          if (p) {
            setList((l) => [p, ...l]);
            setSel(p.id);
          }
        }}
      >
        <Add16Regular /> 새 플레이리스트 만들기
      </button>
    </Dialog>
  );
}

export function AddUrlsDialog({ close, targetTitle }: { close: (v?: string[]) => void; targetTitle: string }) {
  const [text, setText] = useState("");
  const ids = useMemo(() => extractVideoIds(text), [text]);
  return (
    <Dialog
      title="URL로 동영상 추가"
      onClose={() => close()}
      width={520}
      footer={
        <>
          <button className="btn btn-accent" disabled={ids.length === 0} onClick={() => close(ids)}>
            {ids.length ? `${ids.length}개 추가` : "추가"}
          </button>
          <button className="btn" onClick={() => close()}>
            취소
          </button>
        </>
      }
    >
      <div className="mb-2 text-[13px] text-fg2">
        <b className="text-fg">{targetTitle}</b>에 추가할 YouTube 동영상 링크나 ID를 붙여넣으세요. 여러 개는 줄바꿈으로 구분합니다.
      </div>
      <textarea
        className="input min-h-[180px] font-mono text-[12px]"
        placeholder={"https://www.youtube.com/watch?v=...\nhttps://youtu.be/...\nhttps://www.youtube.com/shorts/..."}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="mt-2 text-[12px] text-fg3">
        {ids.length ? `동영상 ${ids.length}개를 찾았습니다.` : "인식된 동영상이 없습니다."} 팁: 동영상 링크를 탐색기 창으로 끌어다 놓아도 추가됩니다.
      </div>
    </Dialog>
  );
}

export function DuplicateDialog({
  close,
  dupCount,
  total,
  targetTitle,
  samples,
}: {
  close: (v?: "skip" | "all") => void;
  dupCount: number;
  total: number;
  targetTitle: string;
  samples: string[];
}) {
  const Option = ({ icon, title, desc, onClick }: { icon: React.ReactNode; title: string; desc: string; onClick: () => void }) => (
    <button
      className="flex w-full items-start gap-3 rounded-[6px] border border-transparent p-3 text-left hover:border-[var(--stroke)] hover:bg-[var(--hover)]"
      onClick={onClick}
    >
      <span className="mt-0.5 text-accent">{icon}</span>
      <span>
        <span className="block text-[14px] font-semibold">{title}</span>
        <span className="block text-[12px] text-fg2">{desc}</span>
      </span>
    </button>
  );
  return (
    <Dialog title="중복된 동영상" onClose={() => close()} width={500} footer={<button className="btn" onClick={() => close()}>취소</button>}>
      <div className="mb-3 text-[13px] text-fg2">
        <b className="text-fg">{targetTitle}</b>에 이미 같은 동영상이 <b className="text-fg">{dupCount}개</b> 있습니다. ({total}개 중)
        <ul className="mt-2 list-inside list-disc text-[12px] text-fg3">
          {samples.slice(0, 3).map((s, i) => (
            <li key={i} className="truncate">
              {s}
            </li>
          ))}
          {dupCount > 3 && <li>외 {dupCount - 3}개</li>}
        </ul>
      </div>
      <Option
        icon={<SkipForwardTab20Regular />}
        title="중복 동영상 건너뛰기"
        desc={`새로운 ${total - dupCount}개만 추가합니다. (권장)`}
        onClick={() => close("skip")}
      />
      <Option icon={<DocumentCopy20Regular />} title="그래도 모두 추가" desc="같은 동영상이 플레이리스트에 두 번 들어갑니다." onClick={() => close("all")} />
    </Dialog>
  );
}

const SHORTCUTS: [string, string][] = [
  ["Ctrl + C / X / V", "복사 / 잘라내기 / 붙여넣기"],
  ["Ctrl + Z", "실행 취소"],
  ["Delete", "휴지통으로 이동"],
  ["Shift + Delete", "영구 삭제"],
  ["F2", "이름 바꾸기"],
  ["Ctrl + Shift + N", "새 플레이리스트"],
  ["Ctrl + A", "모두 선택"],
  ["Enter", "열기 / 재생"],
  ["Alt + Enter", "속성"],
  ["Alt + ← / →", "뒤로 / 앞으로"],
  ["Alt + ↑ / Backspace", "상위 폴더 / 뒤로"],
  ["F5", "새로 고침"],
  ["Ctrl + F, F3", "검색"],
  ["Ctrl + L, Alt + D", "주소 표시줄"],
  ["Ctrl + T / W", "새 탭 / 탭 닫기"],
  ["Ctrl + Tab", "다음 탭"],
  ["Ctrl + N", "새 창"],
  ["탭을 아래로 끌기", "탭을 새 창으로 분리 (다른 창 탭 줄에 놓으면 합치기)"],
  ["창을 화면 가장자리로 끌기", "절반·4분할 스냅 (위쪽은 최대화)"],
  ["최대화 단추에 마우스 올리기", "스냅 레이아웃"],
  ["Ctrl + Shift + 2/3/6/7", "큰 아이콘 / 보통 아이콘 / 자세히 / 타일"],
  ["Ctrl + 마우스 휠", "아이콘 크기 변경"],
  ["Alt + P", "미리 보기 창"],
  ["Alt + Shift + P", "세부 정보 창"],
  ["Shift + F10", "상황에 맞는 메뉴"],
  ["끌어서 놓기", "이동 (Ctrl 누르면 복사)"],
];

export function ShortcutsDialog({ close }: { close: () => void }) {
  return (
    <Dialog
      title="바로 가기 키"
      onClose={close}
      width={520}
      footer={
        <button className="btn btn-accent" onClick={close}>
          닫기
        </button>
      }
    >
      <dl className="grid grid-cols-[180px_1fr] gap-y-1.5 text-[13px]">
        {SHORTCUTS.map(([k, v]) => (
          <div key={k} className="contents">
            <dt>
              <kbd className="rounded-[4px] border border-[var(--stroke-2)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11.5px]">{k}</kbd>
            </dt>
            <dd className="text-fg2">{v}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}

export function AboutDialog({ close }: { close: () => void }) {
  return (
    <Dialog
      title="YouTube 탐색기 정보"
      onClose={close}
      width={460}
      footer={
        <button className="btn btn-accent" onClick={close}>
          확인
        </button>
      }
    >
      <div className="flex items-center gap-3 border-b border-[var(--stroke)] pb-4">
        <AppIcon size={48} />
        <div>
          <div className="font-display text-[22px] font-semibold">YouTube 탐색기</div>
          <div className="text-[12px] text-fg2">YouTube 플레이리스트를 파일처럼 관리하세요</div>
        </div>
      </div>
      <div className="space-y-2 pt-4 text-[13px] text-fg2">
        <p>버전 2.0 (빌드 2026.12)</p>
        <p>
          YouTube Data API v3를 사용합니다. 모든 작업은 브라우저에서 직접 YouTube로 전송되며, 토큰과 데이터는 이 기기에만 저장됩니다.
        </p>
        <p>이 앱은 YouTube 또는 Microsoft와 관련이 없는 개인 프로젝트입니다.</p>
      </div>
    </Dialog>
  );
}

export function SettingsDialog({
  close,
  mode,
  onResetDemo,
}: {
  close: () => void;
  mode: "google" | "demo";
  onResetDemo: () => void;
}) {
  const [settings, onChange] = useAtom(settingsAtom);
  const Toggle = ({ label, desc, value, onToggle }: { label: string; desc?: string; value: boolean; onToggle: (v: boolean) => void }) => (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-[6px] border border-[var(--stroke-soft)] bg-[var(--card)] px-4 py-3">
      <span>
        <span className="block text-[13px]">{label}</span>
        {desc && <span className="block text-[12px] text-fg3">{desc}</span>}
      </span>
      <span
        className="relative h-5 w-10 shrink-0 rounded-full border transition-colors"
        style={{
          background: value ? "var(--accent)" : "transparent",
          borderColor: value ? "var(--accent)" : "var(--text-2)",
        }}
      >
        <input type="checkbox" className="sr-only" checked={value} onChange={(e) => onToggle(e.target.checked)} />
        <span
          className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full transition-all"
          style={{ left: value ? 23 : 4, background: value ? "var(--on-accent)" : "var(--text-2)" }}
        />
      </span>
    </label>
  );
  return (
    <Dialog
      title="설정"
      onClose={close}
      width={520}
      footer={
        <button className="btn btn-accent" onClick={close}>
          닫기
        </button>
      }
    >
      <div className="space-y-1.5">
        <div className="rounded-[6px] border border-[var(--stroke-soft)] bg-[var(--card)] px-4 py-3">
          <div className="mb-2 text-[13px]">테마</div>
          <div className="flex gap-2">
            {(["system", "light", "dark"] as const).map((t) => (
              <button key={t} className={`btn !min-w-0 flex-1 ${settings.theme === t ? "btn-accent" : ""}`} onClick={() => onChange({ theme: t })}>
                {t === "system" ? "시스템 설정" : t === "light" ? "밝게" : "어둡게"}
              </button>
            ))}
          </div>
        </div>
        <Toggle label="항목 확인란" desc="항목 옆에 확인란을 표시해 여러 개를 쉽게 선택합니다." value={settings.checkboxes} onToggle={(v) => onChange({ checkboxes: v })} />
        <Toggle label="삭제 확인 대화 상자 표시" desc="휴지통으로 보내기 전에 확인합니다." value={settings.confirmDelete} onToggle={(v) => onChange({ confirmDelete: v })} />
        <label className="flex items-center justify-between gap-4 rounded-[6px] border border-[var(--stroke-soft)] bg-[var(--card)] px-4 py-3">
          <span>
            <span className="block text-[13px]">일일 API 할당량</span>
            <span className="block text-[12px] text-fg3">Google Cloud 프로젝트의 할당량 (기본 {formatNumber(DAILY_QUOTA)})</span>
          </span>
          <input
            type="number"
            className="input !w-28 text-right"
            min={1000}
            step={1000}
            value={settings.dailyQuota}
            onChange={(e) => onChange({ dailyQuota: Math.max(1000, Number(e.target.value) || DAILY_QUOTA) })}
          />
        </label>
        {mode === "demo" && (
          <div className="flex items-center justify-between gap-4 rounded-[6px] border border-[var(--stroke-soft)] bg-[var(--card)] px-4 py-3">
            <span>
              <span className="block text-[13px]">데모 데이터 초기화</span>
              <span className="block text-[12px] text-fg3">샘플 플레이리스트를 처음 상태로 되돌립니다.</span>
            </span>
            <button className="btn" onClick={onResetDemo}>
              <ArrowRepeatAll20Regular /> 초기화
            </button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
