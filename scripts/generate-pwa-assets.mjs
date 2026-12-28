// PWA 아이콘 · iOS 시작 화면 생성기.  실행: node scripts/generate-pwa-assets.mjs
// 앱 안의 아이콘(폴더 + 재생)과 바탕 화면('블룸')을 그대로 써서, 홈 화면 → 시작 화면 → 앱이 한 몸처럼 이어지게 한다.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = (p) => join(root, "public", p);
mkdirSync(out("icons"), { recursive: true });
mkdirSync(out("splash"), { recursive: true });

const PETAL = "M0 0 C 120 -60, 260 -260, 40 -430 C -40 -300, -110 -150, 0 0 Z";
const PETAL_B = "M0 0 C 80 -40, 180 -180, 30 -300 C -30 -220, -80 -100, 0 0 Z";

/** src/components/shell/Wallpaper.tsx 와 같은 그림 */
function wallpaperDefs(dark, p = "wp") {
  const bg = dark ? ["#02040c", "#071633", "#0a2a63"] : ["#c9dcf5", "#8fb6ea", "#3d7ad6"];
  const petals = dark
    ? ["#1b5fd6", "#2f7cf2", "#4a96ff", "#1144a8", "#6aa9ff"]
    : ["#1f63d8", "#3b82f6", "#6aa8ff", "#1849a9", "#a8cbff"];
  const defs = `
    <radialGradient id="${p}-bg" cx="50%" cy="58%" r="75%">
      <stop offset="0" stop-color="${bg[2]}"/><stop offset="0.55" stop-color="${bg[1]}"/><stop offset="1" stop-color="${bg[0]}"/>
    </radialGradient>
    ${petals
      .map(
        (c, i) => `<linearGradient id="${p}-p${i}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${c}" stop-opacity="0.95"/><stop offset="1" stop-color="${c}" stop-opacity="0.15"/></linearGradient>`,
      )
      .join("")}
    <filter id="${p}-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="${p}-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="60"/></filter>`;
  const body = `
    <rect width="1600" height="1000" fill="url(#${p}-bg)"/>
    <ellipse cx="800" cy="640" rx="520" ry="260" fill="${petals[2]}" opacity="${dark ? 0.25 : 0.35}" filter="url(#${p}-soft)"/>
    <g transform="translate(800 600)" filter="url(#${p}-blur)">
      ${[-62, -38, -14, 12, 36, 60]
        .map((a, i) => `<path d="${PETAL}" fill="url(#${p}-p${i % 5})" opacity="0.78" transform="rotate(${a}) scale(${1 - Math.abs(a) / 260})"/>`)
        .join("")}
      ${[-80, -25, 25, 80].map((a, i) => `<path d="${PETAL_B}" fill="url(#${p}-p${(i + 2) % 5})" opacity="0.55" transform="rotate(${a})"/>`).join("")}
    </g>
    <circle cx="800" cy="600" r="70" fill="${dark ? "#9cc6ff" : "#e8f2ff"}" opacity="0.25" filter="url(#${p}-soft)"/>`;
  return { defs, body };
}

/** 앱 안의 AppIcon (48 단위 좌표) */
const GLYPH_DEFS = `
  <linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd96a"/><stop offset="1" stop-color="#f7b52c"/></linearGradient>
  <linearGradient id="gp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5a5a"/><stop offset="1" stop-color="#d6161b"/></linearGradient>
  <filter id="gs" x="-40%" y="-40%" width="180%" height="180%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="1.4"/><feOffset dy="1.4"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.38"/></feComponentTransfer>
    <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;
const GLYPH = `
  <g filter="url(#gs)">
    <path d="M4 9a3 3 0 0 1 3-3h11l4 4h19a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#e1a01b"/>
    <path d="M3 16a3 3 0 0 1 3-3h36a3 3 0 0 1 3 3v21a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="url(#gf)"/>
    <circle cx="33" cy="32" r="11" fill="url(#gp)" stroke="#fff" stroke-width="1.5"/>
    <path d="M30 27.2v9.6l8-4.8z" fill="#fff"/>
  </g>`;

/**
 * 앱 타일: 바탕 화면의 블룸을 확대해 깔고 가운데 폴더 아이콘.
 * radius: 모서리 둥글기 (0 = iOS/마스커블처럼 꽉 찬 정사각형), scale: 아이콘 크기 (캔버스 대비)
 */
function tileSvg({ size = 512, radius = 0, scale = 0.62 }) {
  const wp = wallpaperDefs(true, "t");
  const k = (size * scale) / 42; // 아이콘 폭 ≈ 42 단위
  const r = radius * size;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    ${wp.defs}${GLYPH_DEFS}
    <clipPath id="clip"><rect width="${size}" height="${size}" rx="${r}"/></clipPath>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#clip)">
    <svg x="0" y="0" width="${size}" height="${size}" viewBox="560 260 480 480" preserveAspectRatio="xMidYMid slice">${wp.body}</svg>
    <rect width="${size}" height="${size}" fill="url(#sheen)"/>
    ${radius ? `<rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="${r - 1}" fill="none" stroke="#fff" stroke-opacity="0.18" stroke-width="2"/>` : ""}
  </g>
  <g transform="translate(${size / 2} ${size / 2 + size * 0.01}) scale(${k}) translate(-24 -24.5)">${GLYPH}</g>
</svg>`;
}

const APPLE =
  "M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z";

/** iOS 시작 화면: 웹의 부팅 화면(src/app/page.tsx)과 같은 위치에 로고 → 이어질 때 튀지 않는다 */
function splashSvg(w, h, dpr) {
  // 로고 78×96, 그 아래 여백 64 + 막대 5 를 합쳐 가운데 정렬
  const x = (w / dpr - 78) / 2;
  const y = (h / dpr - (96 + 64 + 5)) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w / dpr} ${h / dpr}">
  <rect width="100%" height="100%" fill="#000"/>
  <svg x="${x}" y="${y}" width="78" height="96" viewBox="4 32 376 448"><path d="${APPLE}" fill="#fff"/></svg>
</svg>`;
}

const png = (svg, file) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(out(file));
const pngSmall = (svg, file) =>
  sharp(Buffer.from(svg)).png({ compressionLevel: 9, palette: true, colors: 16, effort: 10 }).toFile(out(file));

await Promise.all([
  png(tileSvg({ size: 512, radius: 0.225, scale: 0.6 }), "icons/icon-512.png"),
  png(tileSvg({ size: 192, radius: 0.225, scale: 0.6 }), "icons/icon-192.png"),
  png(tileSvg({ size: 512, radius: 0, scale: 0.5 }), "icons/maskable-512.png"),
  png(tileSvg({ size: 192, radius: 0, scale: 0.5 }), "icons/maskable-192.png"),
  png(tileSvg({ size: 180, radius: 0, scale: 0.6 }), "apple-touch-icon.png"),
]);
writeFileSync(out("icons/app-tile.svg"), tileSvg({ size: 512, radius: 0.225, scale: 0.6 }));

// 기기별 시작 화면 (CSS 크기 × 배율). 넓은 기기는 가로로도 켤 수 있다.
export const SPLASH = [
  [440, 956, 3], [420, 912, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3],
  [375, 812, 3], [414, 896, 2], [375, 667, 2],
  [466, 678, 3], [626, 890, 3], // iPhone Duo 바깥 · 안쪽
  [1032, 1376, 2], [1024, 1366, 2], [834, 1210, 2], [834, 1194, 2], [820, 1180, 2], [768, 1024, 2], [744, 1133, 2],
];
const list = [];
for (const [cw, ch, dpr] of SPLASH) {
  for (const land of cw > 450 ? [false, true] : [false]) {
    const name = `splash/${cw}x${ch}@${dpr}${land ? "-land" : ""}.png`;
    const [w, h] = land ? [ch, cw] : [cw, ch];
    await pngSmall(splashSvg(w * dpr, h * dpr, dpr), name);
    // iOS의 device-width/height는 가로로 눕혀도 세로 기준이다
    list.push({ cw, ch, dpr, land, url: "/" + name });
  }
}
writeFileSync(join(root, "src", "app", "splash.json"), JSON.stringify(list) + "\n");
console.log("done", list.length, "splash images");
