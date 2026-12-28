"use client";

import { ArrowUndo16Regular, Link16Regular, Open16Regular, Play16Filled, Info24Regular, Search16Regular } from "@fluentui/react-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { qk } from "@/hooks/data";
import {
  formatCompact,
  formatDate,
  formatDuration,
  formatNumber,
  formatTotalDuration,
  playlistUrl,
  privacyLabel,
  videoUrl,
} from "@/lib/format";
import type { Playlist, PlaylistItem } from "@/lib/types";
import { FolderIcon, RecycleBinIcon, Thumb } from "../icons";
import type { Commands } from "./commands";
import { useExplorer } from "./model";

function Prop({ label, value }: { label: string; value?: React.ReactNode }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div className="flex gap-2 py-[3px] text-[12.5px]">
      <span className="w-[84px] shrink-0 text-fg2">{label}</span>
      <span className="min-w-0 flex-1 break-words">{value}</span>
    </div>
  );
}

function Actions({ children }: { children: React.ReactNode }) {
  return <div className="mt-3 flex flex-wrap gap-1.5">{children}</div>;
}

function useContainingPlaylists(videoId: string | undefined) {
  const m = useExplorer();
  const qc = useQueryClient();
  return useMemo(() => {
    if (!videoId) return { list: [] as Playlist[], checked: 0 };
    const list: Playlist[] = [];
    let checked = 0;
    const pls = [...(m.playlists ?? [])];
    if (m.likesPlaylist) pls.push(m.likesPlaylist);
    for (const p of pls) {
      const items = qc.getQueryData<PlaylistItem[]>(qk.items(m.mode, p.id));
      if (!items) continue;
      checked++;
      if (items.some((i) => i.videoId === videoId)) list.push(p);
    }
    return { list, checked, total: pls.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, m.playlists, m.likesPlaylist, m.allItems, m.items, qc, m.mode]);
}

function VideoDetails({ item, cmd }: { item: PlaylistItem; cmd: Commands }) {
  const m = useExplorer();
  const [more, setMore] = useState(false);
  const containing = useContainingPlaylists(item.videoId);
  const total = (m.playlists?.length ?? 0) + (m.likesPlaylist ? 1 : 0);
  return (
    <>
      {m.settings.showPreview && !item.unavailable ? (
        <div className="overflow-hidden rounded-[6px] bg-black" style={{ aspectRatio: "16/9" }}>
          <iframe
            key={item.videoId}
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${item.videoId}?rel=0`}
            title={item.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <button className="group relative block w-full" onClick={() => cmd.open({ kind: "video", key: `v:${item.id}`, item })} disabled={item.unavailable}>
          <Thumb src={item.thumbnail} duration={item.durationSec} unavailable={item.unavailable} rounded={6} />
          {!item.unavailable && (
            <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-white">
                <Play16Filled />
              </span>
            </span>
          )}
        </button>
      )}
      <div className="mt-3 text-[14px] font-semibold leading-5">{item.title}</div>
      <div className="mt-0.5 text-[12.5px] text-fg2">{item.channelTitle}</div>
      {item.unavailable && (
        <div className="mt-2 rounded-[4px] border border-[var(--stroke)] bg-[var(--hover)] p-2 text-[12px] text-fg2">
          삭제되었거나 비공개로 전환된 동영상입니다. 정리 도구 → &apos;사용할 수 없는 동영상 선택&apos;으로 한 번에 지울 수 있어요.
        </div>
      )}
      <Actions>
        <button className="btn !min-w-0 !px-3" disabled={item.unavailable} onClick={() => cmd.open({ kind: "video", key: `v:${item.id}`, item })}>
          <Play16Filled /> 재생
        </button>
        <a className="btn !min-w-0 !px-3" href={videoUrl(item.videoId, item.playlistId)} target="_blank" rel="noreferrer">
          <Open16Regular /> YouTube
        </a>
        <button className="btn !min-w-0 !px-3" onClick={() => cmd.share([{ kind: "video", key: `v:${item.id}`, item }])}>
          <Link16Regular /> 링크
        </button>
      </Actions>
      <div className="mt-4 border-t border-[var(--stroke)] pt-3">
        <div className="mb-1 text-[12px] font-semibold">속성</div>
        <Prop label="길이" value={formatDuration(item.durationSec)} />
        <Prop label="조회수" value={item.viewCount !== undefined ? `${formatNumber(item.viewCount)}회 (${formatCompact(item.viewCount)})` : undefined} />
        <Prop label="좋아요" value={item.likeCount !== undefined ? formatNumber(item.likeCount) : undefined} />
        <Prop label="게시 날짜" value={formatDate(item.videoPublishedAt)} />
        <Prop label="추가한 날짜" value={formatDate(item.addedAt)} />
        <Prop label="위치" value={`${m.titles.get(item.playlistId) ?? ""} · ${item.position + 1}번째`} />
      </div>
      <div className="mt-3 border-t border-[var(--stroke)] pt-3">
        <div className="mb-1 flex items-center justify-between text-[12px] font-semibold">
          <span>포함된 플레이리스트</span>
          {containing.checked < total && (
            <button className="tool !h-6 !px-1.5 text-[11.5px] font-normal text-accent" onClick={() => m.setIndexAll(true)}>
              <Search16Regular /> 전체 확인
            </button>
          )}
        </div>
        {containing.list.map((p) => (
          <button key={p.id} className="flex w-full items-center gap-2 rounded-[4px] px-1 py-1 text-left text-[12.5px] hover:bg-[var(--hover)]" onClick={() => m.navigate({ kind: "playlist", id: p.id })}>
            <FolderIcon size={16} special={p.special} />
            <span className="truncate">{p.title}</span>
          </button>
        ))}
        {containing.checked < total && (
          <div className="mt-1 text-[11.5px] text-fg3">
            {containing.checked}/{total}개 플레이리스트에서 확인했습니다.
          </div>
        )}
      </div>
      {item.description && (
        <div className="mt-3 border-t border-[var(--stroke)] pt-3">
          <div className="mb-1 text-[12px] font-semibold">설명</div>
          <div className={`whitespace-pre-line break-words text-[12px] leading-[18px] text-fg2 ${more ? "" : "line-clamp-[8]"}`} style={more ? undefined : { display: "-webkit-box", WebkitLineClamp: 8, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {item.description}
          </div>
          <button className="mt-1 text-[12px] text-accent hover:underline" onClick={() => setMore((v) => !v)}>
            {more ? "간략히" : "더 보기"}
          </button>
        </div>
      )}
    </>
  );
}

function PlaylistDetails({ p, items, cmd }: { p: Playlist; items?: PlaylistItem[]; cmd: Commands }) {
  const m = useExplorer();
  const total = items?.reduce((s, i) => s + (i.durationSec ?? 0), 0);
  const unavailable = items?.filter((i) => i.unavailable).length;
  const dupCount = items ? items.length - new Set(items.map((i) => i.videoId)).size : undefined;
  return (
    <>
      <div className="flex justify-center py-2">
        <FolderIcon size={132} thumb={p.thumbnail} special={p.special} readOnly={p.readOnly} />
      </div>
      <div className="mt-2 text-[14px] font-semibold leading-5">{p.title}</div>
      <div className="mt-0.5 text-[12.5px] text-fg2">
        {p.special === "likes" ? "좋아요 목록" : p.readOnly ? `${p.channelTitle}의 플레이리스트` : "플레이리스트"} · 동영상 {formatNumber(p.itemCount)}개
      </div>
      <Actions>
        {m.current?.id !== p.id && (
          <button className="btn !min-w-0 !px-3" onClick={() => m.navigate({ kind: "playlist", id: p.id })}>
            열기
          </button>
        )}
        <button
          className="btn !min-w-0 !px-3"
          onClick={async () => cmd.play((items ?? (await cmd.ops.ensureItems(p.id))).filter((i) => !i.unavailable), 0, p.title)}
        >
          <Play16Filled /> 모두 재생
        </button>
        <a className="btn !min-w-0 !px-3" href={playlistUrl(p.id)} target="_blank" rel="noreferrer">
          <Open16Regular /> YouTube
        </a>
      </Actions>
      <div className="mt-4 border-t border-[var(--stroke)] pt-3">
        <div className="mb-1 text-[12px] font-semibold">속성</div>
        {!p.special && <Prop label="공개 범위" value={privacyLabel(p.privacy)} />}
        <Prop label="총 재생 시간" value={total !== undefined ? formatTotalDuration(total) : undefined} />
        <Prop label="사용 불가" value={unavailable ? `${unavailable}개` : undefined} />
        <Prop label="중복" value={dupCount ? `${dupCount}개` : undefined} />
        {!p.special && <Prop label="만든 날짜" value={formatDate(p.publishedAt)} />}
        <Prop label="소유자" value={p.channelTitle} />
      </div>
      {(unavailable || dupCount) ? (
        <div className="mt-3 rounded-[6px] border border-[var(--stroke)] bg-[var(--card)] p-2.5 text-[12px] text-fg2">
          💡 정리할 항목이 있어요.
          <div className="mt-2 flex flex-wrap gap-1.5">
            {!!dupCount && m.current?.id === p.id && (
              <button className="btn !h-7 !min-w-0 !px-2 text-[12px]" onClick={cmd.selectDuplicates}>
                중복 선택
              </button>
            )}
            {!!unavailable && m.current?.id === p.id && (
              <button className="btn !h-7 !min-w-0 !px-2 text-[12px]" onClick={cmd.selectUnavailable}>
                사용 불가 선택
              </button>
            )}
          </div>
        </div>
      ) : null}
      {p.description && (
        <div className="mt-3 border-t border-[var(--stroke)] pt-3">
          <div className="mb-1 text-[12px] font-semibold">설명</div>
          <div className="whitespace-pre-line break-words text-[12px] text-fg2">{p.description}</div>
        </div>
      )}
    </>
  );
}

export function DetailsPane({ cmd }: { cmd: Commands }) {
  const m = useExplorer();
  const sel = m.selected;
  let body: React.ReactNode;

  if (sel.length === 1 && sel[0].kind === "video") {
    body = <VideoDetails item={sel[0].item} cmd={cmd} />;
  } else if (sel.length === 1 && sel[0].kind === "playlist") {
    const p = sel[0].playlist;
    body = <PlaylistDetails p={p} items={m.allItems.get(p.id)} cmd={cmd} />;
  } else if (sel.length === 1 && sel[0].kind === "bin") {
    const b = sel[0].bin;
    body = (
      <>
        {b.kind === "video" ? (
          <Thumb src={b.item.thumbnail} duration={b.item.durationSec} unavailable={b.item.unavailable} rounded={6} />
        ) : (
          <div className="flex justify-center">
            <FolderIcon size={120} />
          </div>
        )}
        <div className="mt-3 text-[14px] font-semibold">{b.kind === "video" ? b.item.title : b.playlist.title}</div>
        <div className="mt-3 border-t border-[var(--stroke)] pt-3">
          <Prop label="종류" value={b.kind === "video" ? "동영상" : `플레이리스트 (${b.items.length}개)`} />
          <Prop label="원래 위치" value={b.kind === "video" ? b.fromTitle : "내 플레이리스트"} />
          <Prop label="삭제한 날짜" value={formatDate(b.deletedAt)} />
        </div>
        <Actions>
          <button className="btn btn-accent !min-w-0 !px-3" onClick={() => cmd.restoreSelected()}>
            <ArrowUndo16Regular /> 복원
          </button>
        </Actions>
      </>
    );
  } else if (sel.length > 1) {
    const vids = m.selectedVideos;
    const total = vids.reduce((s, v) => s + (v.durationSec ?? 0), 0);
    body = (
      <>
        <div className="relative mx-auto mt-4 h-[120px] w-[200px]">
          {vids.slice(0, 3).map((v, i) => (
            <div key={v.id} className="absolute w-[170px] shadow-md" style={{ left: i * 14, top: i * 14, zIndex: 3 - i }}>
              <Thumb src={v.thumbnail} unavailable={v.unavailable} rounded={6} showDuration={false} />
            </div>
          ))}
          {!vids.length && <FolderIcon size={120} />}
        </div>
        <div className="mt-6 text-[14px] font-semibold">{sel.length}개 항목 선택함</div>
        {vids.length > 0 && (
          <div className="mt-3 border-t border-[var(--stroke)] pt-3">
            <Prop label="총 재생 시간" value={formatTotalDuration(total)} />
            <Prop label="채널" value={`${new Set(vids.map((v) => v.channelTitle)).size}개`} />
            <Prop label="사용 불가" value={vids.filter((v) => v.unavailable).length || undefined} />
          </div>
        )}
        {vids.length > 0 && (
          <Actions>
            <button className="btn !min-w-0 !px-3" onClick={() => cmd.play(vids, 0, "선택한 항목")}>
              <Play16Filled /> 선택 항목 재생
            </button>
          </Actions>
        )}
      </>
    );
  } else if (m.loc.kind === "playlist" && m.current) {
    body = <PlaylistDetails p={m.current} items={m.items} cmd={cmd} />;
  } else if (m.loc.kind === "recycle") {
    body = (
      <div className="flex flex-col items-center pt-8 text-center">
        <RecycleBinIcon size={96} full={m.bin.length > 0} />
        <div className="mt-3 text-[14px] font-semibold">휴지통</div>
        <div className="mt-1 text-[12px] text-fg2">{m.bin.length}개 항목</div>
        <div className="mt-4 text-[12px] leading-[18px] text-fg3">
          YouTube에서 삭제한 동영상과 플레이리스트의 기록이 이 브라우저에 보관됩니다. 복원하면 원래 플레이리스트의 원래 위치에 다시 추가됩니다.
        </div>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col items-center pt-16 text-center text-fg3">
        <Info24Regular />
        <div className="mt-2 text-[12.5px]">세부 정보를 보려면 항목을 선택하세요.</div>
      </div>
    );
  }

  return (
    <aside className="scroll h-full p-4" style={{ background: "var(--surface-2)" }} aria-label="세부 정보 창">
      {body}
    </aside>
  );
}
