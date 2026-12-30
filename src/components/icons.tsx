"use client";

import { Progress } from "os-native-ui";
import { useId, useState, type CSSProperties } from "react";
import { formatDuration } from "@/lib/format";
import { EyeOff20Regular, LockClosed12Filled, Heart12Filled, VideoOff20Regular } from "@fluentui/react-icons";

/** 앱 아이콘: 폴더 + 재생 버튼 */
export function AppIcon({ size = 20 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd96a" />
          <stop offset="1" stopColor="#f7b52c" />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff5a5a" />
          <stop offset="1" stopColor="#d6161b" />
        </linearGradient>
      </defs>
      <path d="M4 9a3 3 0 0 1 3-3h11l4 4h19a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#e1a01b" />
      <path d="M3 16a3 3 0 0 1 3-3h36a3 3 0 0 1 3 3v21a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill={`url(#${id}f)`} />
      <circle cx="33" cy="32" r="11" fill={`url(#${id}p)`} stroke="#fff" strokeWidth="1.5" />
      <path d="M30 27.2v9.6l8-4.8z" fill="#fff" />
    </svg>
  );
}

/** 시작 버튼 아이콘 (원형 패널 + 재생) */
export function StartIcon({ size = 24 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4cc2ff" />
          <stop offset="1" stopColor="#0063d1" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="6" fill={`url(#${id})`} />
      <path d="M9.5 7.5v9l7.5-4.5z" fill="#fff" />
      <rect x="2" y="2" width="20" height="20" rx="6" fill="none" stroke="rgba(255,255,255,.35)" />
    </svg>
  );
}

export function FolderIcon({
  size = 64,
  thumb,
  special,
  readOnly,
  privacy,
}: {
  size?: number;
  thumb?: string;
  special?: "likes";
  readOnly?: boolean;
  privacy?: string;
}) {
  const id = useId().replace(/:/g, "");
  const [failed, setFailed] = useState(false);
  const showThumb = thumb && !failed && size >= 32;
  const frontY = showThumb ? 25 : 17;
  return (
    <div className="relative inline-block" style={{ width: size, height: size * 0.82 }}>
      <svg width={size} height={size * 0.82} viewBox="0 0 64 52" aria-hidden>
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--folder-front-1)" />
            <stop offset="1" stopColor="var(--folder-front-2)" />
          </linearGradient>
          <clipPath id={`${id}c`}>
            <rect x="8" y="9" width="48" height="27" rx="2" />
          </clipPath>
        </defs>
        <path
          d="M3 6a3 3 0 0 1 3-3h15.5a3 3 0 0 1 2.1.9L27 7.2h31a3 3 0 0 1 3 3V46a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"
          fill="var(--folder-back)"
        />
        {showThumb ? (
          <g clipPath={`url(#${id}c)`}>
            <rect x="8" y="9" width="48" height="27" fill="#fff" />
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <image
              href={thumb}
              x="8"
              y="9"
              width="48"
              height="27"
              preserveAspectRatio="xMidYMid slice"
              onError={() => setFailed(true)}
            />
          </g>
        ) : (
          <rect x="9" y="10" width="46" height="20" rx="1.5" fill="#fff" opacity="0.92" />
        )}
        <path
          d={`M1.5 ${frontY + 3}a3 3 0 0 1 3-3h55a3 3 0 0 1 3 3V46a3 3 0 0 1-3 3h-55a3 3 0 0 1-3-3z`}
          fill={`url(#${id}f)`}
        />
        <path d={`M4.5 ${frontY + 0.6}h55`} stroke="rgba(255,255,255,.55)" strokeWidth="1" />
      </svg>
      {special === "likes" && (
        <span
          className="absolute flex items-center justify-center rounded-full bg-[#e81224] text-white shadow"
          style={{ right: size * 0.06, bottom: size * 0.06, width: size * 0.3, height: size * 0.3 }}
        >
          <Heart12Filled style={{ width: size * 0.18, height: size * 0.18 }} />
        </span>
      )}
      {special !== "likes" && readOnly && size >= 32 && (
        <span
          className="absolute flex items-center justify-center rounded-full bg-[#5c5c5c] text-white shadow"
          style={{ right: size * 0.06, bottom: size * 0.06, width: size * 0.26, height: size * 0.26 }}
        >
          <LockClosed12Filled style={{ width: size * 0.15, height: size * 0.15 }} />
        </span>
      )}
      {privacy === "private" && !readOnly && !special && size >= 48 && (
        <span
          className="absolute flex items-center justify-center rounded-full bg-black/55 text-white"
          style={{ left: size * 0.06, bottom: size * 0.08, width: size * 0.24, height: size * 0.24 }}
          title="비공개"
        >
          <LockClosed12Filled style={{ width: size * 0.13, height: size * 0.13 }} />
        </span>
      )}
    </div>
  );
}

export function RecycleBinIcon({ size = 20, full }: { size?: number; full?: boolean }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b9d7f2" />
          <stop offset="0.5" stopColor="#e9f3fc" />
          <stop offset="1" stopColor="#a8c9e8" />
        </linearGradient>
      </defs>
      {full && (
        <>
          <rect x="15" y="5" width="12" height="15" rx="1" fill="#fff" stroke="#9db7cf" transform="rotate(-14 21 12)" />
          <rect x="22" y="6" width="12" height="15" rx="1" fill="#ffe9a8" stroke="#d7b75a" transform="rotate(10 28 13)" />
        </>
      )}
      <path d="M9 14h30l-3 28a3 3 0 0 1-3 2.6H15A3 3 0 0 1 12 42z" fill={`url(#${id}g)`} stroke="#6f95b8" strokeWidth="1.2" />
      <path d="M17 19l1.4 20M24 19v20M31 19l-1.4 20" stroke="#7aa0c2" strokeWidth="1.3" strokeLinecap="round" opacity=".8" />
      <rect x="7" y="11" width="34" height="4.5" rx="2" fill="#cfe2f4" stroke="#6f95b8" strokeWidth="1.2" />
    </svg>
  );
}

export function PlayerAppIcon({ size = 20 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8a65" />
          <stop offset="1" stopColor="#e6283f" />
        </linearGradient>
      </defs>
      <rect x="4" y="8" width="40" height="32" rx="7" fill={`url(#${id})`} />
      <path d="M20 17v14l12-7z" fill="#fff" />
    </svg>
  );
}

export function Thumb({
  src,
  duration,
  unavailable,
  className = "",
  rounded = 4,
  showDuration = true,
}: {
  src?: string;
  duration?: number;
  unavailable?: boolean;
  className?: string;
  rounded?: number;
  showDuration?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-[var(--hover)] ${className}`}
      style={{ borderRadius: rounded, aspectRatio: "16 / 9" }}
    >
      {src && !failed && !unavailable ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-fg3">
          {unavailable ? <EyeOff20Regular /> : <VideoOff20Regular />}
        </div>
      )}
      {showDuration && duration !== undefined && !unavailable && (
        <span className="absolute bottom-[3px] right-[3px] rounded-[3px] bg-black/75 px-1 py-[1px] text-[10px] font-semibold leading-tight text-white">
          {formatDuration(duration)}
        </span>
      )}
    </div>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return <Progress shape="circular" size="small" aria-label="불러오는 중" style={{ "--nui-progress-circle-small": `${size}px` } as CSSProperties} />;
}

export function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
