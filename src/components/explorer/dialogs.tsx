"use client";

import {
  Add16Regular,
  ArrowRepeatAll20Regular,
  Checkmark16Regular,
  Copy16Regular,
  DocumentCopy20Regular,
  Open16Regular,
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
import { say } from "@/lib/keys";
import { DAILY_QUOTA } from "@/lib/quota";
import type { PlaylistInput } from "@/lib/backend/types";
import { useAtom } from "jotai";
import { Button, IconButton, List, ListItem, RadioGroup, SearchField, TextField } from "os-native-ui";
import { settingsAtom } from "@/store/atoms";
import { AppIcon, FolderIcon, Thumb } from "../icons";
import { SwitchItem } from "../Native";
import { Dialog } from "../shell/Dialog";

function PrivacyPicker({ value, onChange }: { value: Privacy; onChange: (p: Privacy) => void }) {
  return (
    <RadioGroup
      className="mt-4"
      label="공개 범위"
      options={(["private", "unlisted", "public"] as Privacy[]).map((p) => ({
        value: p,
        label: privacyLabel(p),
        description: p === "private" ? "나만 볼 수 있음" : p === "unlisted" ? "링크가 있는 사람만" : "누구나 검색하고 볼 수 있음",
      }))}
      value={value}
      onValueChange={onChange}
    />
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
          <Button variant="primary" disabled={!ok} onClick={() => close({ title: title.trim(), description, privacy })}>
            만들기
          </Button>
          <Button onClick={() => close()}>
            취소
          </Button>
        </>
      }
    >
      <TextField
        label="이름"
        value={title}
        maxLength={150}
        onValueChange={setTitle}
        onKeyDown={(e) => e.key === "Enter" && ok && close({ title: title.trim(), description, privacy })}
      />
      <TextField multiline className="mt-4" label="설명 (선택)" rows={2} value={description} onValueChange={setDescription} />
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
      <IconButton
        size="small"
        label="복사"
        title="복사"
        onClick={() => {
          navigator.clipboard?.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        }}
      >
        {done ? <Checkmark16Regular className="text-success" /> : <Copy16Regular />}
      </IconButton>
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
      title={say(`${playlist.title} 속성`, `${playlist.title} 정보`)}
      onClose={() => close()}
      width={520}
      footer={
        <>
          <Button
            variant="primary"
            disabled={ro || !title.trim()}
            onClick={() => close(dirty ? { title: title.trim(), description, privacy } : undefined)}
          >
            확인
          </Button>
          <Button onClick={() => close()}>
            취소
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-4 border-b border-[var(--stroke)] pb-4">
        <FolderIcon size={56} thumb={playlist.thumbnail} special={playlist.special} readOnly={playlist.readOnly} />
        <TextField className="flex-1" label="이름" hideLabel value={title} disabled={ro} maxLength={150} onValueChange={setTitle} />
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
        <TextField multiline label="설명" rows={3} disabled={ro} value={description} onValueChange={setDescription} />
        {ro ? (
          <>
            <div className="mb-1.5 mt-4 text-[12px] text-fg2">공개 범위</div>
            <div>{privacyLabel(playlist.privacy)}</div>
          </>
        ) : (
          <PrivacyPicker value={privacy} onChange={setPrivacy} />
        )}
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
      title={say("동영상 속성", "동영상 정보")}
      onClose={close}
      width={520}
      footer={
        <Button variant="primary" onClick={close}>
          확인
        </Button>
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
          <Button variant="primary" disabled={!sel} onClick={() => close(sel!)}>
            {okLabel}
          </Button>
          <Button onClick={() => close()}>
            취소
          </Button>
        </>
      }
    >
      <div className="mb-2 text-[13px] text-fg2">항목을 넣을 플레이리스트를 선택하세요.</div>
      <SearchField className="mb-2" label="플레이리스트 검색" clearLabel="검색 지우기" placeholder="플레이리스트 검색" value={q} onValueChange={setQ} />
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
      <Button
        variant="plain"
        tone="accent"
        className="mt-2"
        icon={<Add16Regular />}
        onClick={async () => {
          const p = await onCreate();
          if (p) {
            setList((l) => [p, ...l]);
            setSel(p.id);
          }
        }}
      >
        새 플레이리스트 만들기
      </Button>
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
          <Button variant="primary" disabled={ids.length === 0} onClick={() => close(ids)}>
            {ids.length ? `${ids.length}개 추가` : "추가"}
          </Button>
          <Button onClick={() => close()}>
            취소
          </Button>
        </>
      }
    >
      <div className="mb-2 text-[13px] text-fg2">
        <b className="text-fg">{targetTitle}</b>에 추가할 YouTube 동영상 링크나 ID를 붙여넣으세요. 여러 개는 줄바꿈으로 구분합니다.
      </div>
      <TextField
        multiline
        rows={9}
        className="[&_textarea]:!font-mono [&_textarea]:!text-[12px]"
        label="동영상 링크나 ID"
        hideLabel
        placeholder={"https://www.youtube.com/watch?v=...\nhttps://youtu.be/...\nhttps://www.youtube.com/shorts/..."}
        value={text}
        onValueChange={setText}
      />
      <div className="mt-2 text-[12px] text-fg3">
        {ids.length ? `동영상 ${ids.length}개를 찾았습니다.` : "인식된 동영상이 없습니다."} 팁: 동영상 링크를 {say("탐색기 창", "윈도우")}으로 끌어다 놓아도 추가됩니다.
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
    <Dialog title="중복된 동영상" onClose={() => close()} width={500} footer={<Button onClick={() => close()}>취소</Button>}>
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

export type Shortcut = [keys: string, what: string];

const SHORTCUTS: Shortcut[] = [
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

export function ShortcutsDialog({ close, list = SHORTCUTS }: { close: () => void; list?: Shortcut[] }) {
  return (
    <Dialog
      title={say("바로 가기 키", "키보드 단축키")}
      onClose={close}
      width={520}
      footer={
        <Button variant="primary" onClick={close}>
          닫기
        </Button>
      }
    >
      <dl className="grid grid-cols-[180px_1fr] gap-y-1.5 text-[13px]">
        {list.map(([k, v]) => (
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
        <Button variant="primary" onClick={close}>
          확인
        </Button>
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
        <p>이 앱은 YouTube 또는 {say("Microsoft", "Apple")}와 관련이 없는 개인 프로젝트입니다.</p>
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
  return (
    <Dialog
      title="설정"
      onClose={close}
      width={520}
      footer={
        <Button variant="primary" onClick={close}>
          닫기
        </Button>
      }
    >
      <List variant="secondary">
        <ListItem
          label="테마"
          trailing={
            <div className="flex gap-2" role="group" aria-label="테마">
              {(["system", "light", "dark"] as const).map((t) => (
                <Button key={t} variant={settings.theme === t ? "primary" : "secondary"} pressed={settings.theme === t} onClick={() => onChange({ theme: t })}>
                  {t === "system" ? "시스템 설정" : t === "light" ? "밝게" : "어둡게"}
                </Button>
              ))}
            </div>
          }
        />
        <SwitchItem label="항목 확인란" description="항목 옆에 확인란을 표시해 여러 개를 쉽게 선택합니다." value={settings.checkboxes} onChange={(v) => onChange({ checkboxes: v })} />
        <SwitchItem label="삭제 확인 대화 상자 표시" description="휴지통으로 보내기 전에 확인합니다." value={settings.confirmDelete} onChange={(v) => onChange({ confirmDelete: v })} />
        <ListItem
          label="일일 API 할당량"
          description={`Google Cloud 프로젝트의 할당량 (기본 ${formatNumber(DAILY_QUOTA)})`}
          trailing={
            <TextField
              type="number"
              className="w-28 [&_input]:text-right"
              label="일일 API 할당량"
              hideLabel
              min={1000}
              step={1000}
              value={settings.dailyQuota}
              onValueChange={(v) => onChange({ dailyQuota: Math.max(1000, Number(v) || DAILY_QUOTA) })}
            />
          }
        />
        {mode === "demo" && (
          <ListItem
            label="데모 데이터 초기화"
            description="샘플 플레이리스트를 처음 상태로 되돌립니다."
            trailing={
              <Button icon={<ArrowRepeatAll20Regular />} onClick={onResetDemo}>
                초기화
              </Button>
            }
          />
        )}
      </List>
    </Dialog>
  );
}
