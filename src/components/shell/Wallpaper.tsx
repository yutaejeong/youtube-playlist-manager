"use client";

/** 오리지널 '블룸' 느낌의 추상 배경 (SVG 그라데이션으로 직접 그린 그림) */
export function Wallpaper({ dark }: { dark: boolean }) {
  const bg = dark ? ["#02040c", "#071633", "#0a2a63"] : ["#c9dcf5", "#8fb6ea", "#3d7ad6"];
  const petals = dark
    ? ["#1b5fd6", "#2f7cf2", "#4a96ff", "#1144a8", "#6aa9ff"]
    : ["#1f63d8", "#3b82f6", "#6aa8ff", "#1849a9", "#a8cbff"];
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <radialGradient id="wp-bg" cx="50%" cy="58%" r="75%">
          <stop offset="0" stopColor={bg[2]} />
          <stop offset="0.55" stopColor={bg[1]} />
          <stop offset="1" stopColor={bg[0]} />
        </radialGradient>
        {petals.map((c, i) => (
          <linearGradient key={i} id={`wp-p${i}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={c} stopOpacity="0.95" />
            <stop offset="1" stopColor={c} stopOpacity="0.15" />
          </linearGradient>
        ))}
        <filter id="wp-blur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id="wp-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="60" />
        </filter>
      </defs>
      <rect width="1600" height="1000" fill="url(#wp-bg)" />
      <ellipse cx="800" cy="640" rx="520" ry="260" fill={petals[2]} opacity={dark ? 0.25 : 0.35} filter="url(#wp-soft)" />
      <g transform="translate(800 600)" filter="url(#wp-blur)">
        {[-62, -38, -14, 12, 36, 60].map((a, i) => (
          <path
            key={a}
            d="M0 0 C 120 -60, 260 -260, 40 -430 C -40 -300, -110 -150, 0 0 Z"
            fill={`url(#wp-p${i % petals.length})`}
            opacity={0.78}
            transform={`rotate(${a}) scale(${1 - Math.abs(a) / 260})`}
          />
        ))}
        {[-80, -25, 25, 80].map((a, i) => (
          <path
            key={`b${a}`}
            d="M0 0 C 80 -40, 180 -180, 30 -300 C -30 -220, -80 -100, 0 0 Z"
            fill={`url(#wp-p${(i + 2) % petals.length})`}
            opacity={0.55}
            transform={`rotate(${a})`}
          />
        ))}
      </g>
      <circle cx="800" cy="600" r="70" fill={dark ? "#9cc6ff" : "#e8f2ff"} opacity="0.25" filter="url(#wp-soft)" />
    </svg>
  );
}
