"use client";

import { Button } from "os-native-ui";
import { createPortal } from "react-dom";
import type { Commands } from "@/components/explorer/commands";
import { entryTitle, useExplorer } from "@/components/explorer/model";
import { FolderIcon, Thumb } from "@/components/icons";
import { formatDate, formatDuration, formatNumber, privacyLabel } from "@/lib/format";
import { Icon } from "./icons";

/** 스페이스 바로 여는 미리 보기. 초점은 목록에 남아 있어, 화살표로 다음 항목을 이어서 볼 수 있다 */
export function QuickLook({ cmd, onClose }: { cmd: Commands; onClose: () => void }) {
  const m = useExplorer();
  const e = m.selected.find((x) => x.key === m.tab.focus) ?? m.selected[0];
  if (!e) return null;
  const video = e.kind === "video" ? e.item : e.kind === "bin" && e.bin.kind === "video" ? e.bin.item : undefined;
  const playlist = e.kind === "playlist" ? e.playlist : e.kind === "bin" && e.bin.kind === "playlist" ? e.bin.playlist : undefined;
  const facts = video
    ? [video.channelTitle, formatDuration(video.durationSec), video.viewCount !== undefined && `조회수 ${formatNumber(video.viewCount)}회`, formatDate(video.videoPublishedAt)]
    : playlist
      ? [`동영상 ${formatNumber(playlist.itemCount)}개`, !playlist.special && privacyLabel(playlist.privacy), playlist.channelTitle, formatDate(playlist.publishedAt)]
      : [];
  return createPortal(
    <div className="quicklook glass" role="dialog" aria-label={`훑어보기: ${entryTitle(e)}`}>
      <header>
        <button className="round" aria-label="훑어보기 닫기" onClick={onClose}>
          <Icon n="close" size={12} />
        </button>
        <strong>{entryTitle(e)}</strong>
        {e.kind !== "bin" && (
          <Button size="small" onClick={() => (onClose(), cmd.open(e))} disabled={video?.unavailable}>
            {video ? "재생" : "열기"}
          </Button>
        )}
      </header>
      {video ? (
        <div className="ql-media">
          {video.unavailable ? (
            <Thumb src={video.thumbnail} unavailable rounded={0} />
          ) : (
            <iframe key={video.videoId} src={`https://www.youtube-nocookie.com/embed/${video.videoId}?rel=0`} title={video.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          )}
        </div>
      ) : (
        <div className="ql-folder">
          <FolderIcon size={200} thumb={playlist?.thumbnail} special={playlist?.special} />
          {playlist?.description && <p>{playlist.description}</p>}
        </div>
      )}
      <footer aria-live="polite">{facts.filter(Boolean).join("  ·  ")}</footer>
    </div>,
    document.querySelector(".nui-scope") ?? document.body,
  );
}
