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

/** iOS 시작 화면: 잠금 화면과 같은 배경 + 가운데 앱 타일 */
function splashSvg(w, h, dark) {
  const wp = wallpaperDefs(dark, "s");
  const t = Math.round(Math.min(w, h) * 0.24);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${wp.defs}
    <linearGradient id="dim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="rgb(0,20,60)" stop-opacity=".28"/>
      <stop offset=".45" stop-color="rgb(0,10,40)" stop-opacity=".12"/>
      <stop offset="1" stop-color="rgb(0,10,40)" stop-opacity=".35"/>
    </linearGradient>
  </defs>
  <svg width="${w}" height="${h}" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">${wp.body}</svg>
  <rect width="${w}" height="${h}" fill="url(#dim)"/>
  <image href="data:image/svg+xml;base64,${Buffer.from(tileSvg({ size: t, radius: 0.225 })).toString("base64")}"
    x="${(w - t) / 2}" y="${(h - t) / 2 - h * 0.04}" width="${t}" height="${t}"/>
</svg>`;
}

const png = (svg, file) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(out(file));
// 시작 화면은 부드러운 그라데이션뿐이라 256색 + 디더링으로도 티가 안 난다 (용량 1/5)
const pngSmall = (svg, file) =>
  sharp(Buffer.from(svg)).png({ compressionLevel: 9, palette: true, colors: 256, dither: 1, effort: 10 }).toFile(out(file));

await Promise.all([
  png(tileSvg({ size: 512, radius: 0.225, scale: 0.6 }), "icons/icon-512.png"),
  png(tileSvg({ size: 192, radius: 0.225, scale: 0.6 }), "icons/icon-192.png"),
  png(tileSvg({ size: 512, radius: 0, scale: 0.5 }), "icons/maskable-512.png"),
  png(tileSvg({ size: 192, radius: 0, scale: 0.5 }), "icons/maskable-192.png"),
  png(tileSvg({ size: 180, radius: 0, scale: 0.6 }), "apple-touch-icon.png"),
]);
writeFileSync(out("icons/app-tile.svg"), tileSvg({ size: 512, radius: 0.225, scale: 0.6 }));

// 기기별 시작 화면 (CSS 크기 × 배율, 세로)
export const SPLASH = [
  [440, 956, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3],
  [375, 812, 3], [414, 896, 2], [375, 667, 2], [1024, 1366, 2], [834, 1194, 2], [820, 1180, 2],
  [768, 1024, 2], [744, 1133, 2],
];
const list = [];
for (const [cw, ch, dpr] of SPLASH) {
  for (const dark of [true, false]) {
    const name = `splash/${cw}x${ch}@${dpr}-${dark ? "dark" : "light"}.png`;
    await pngSmall(splashSvg(cw * dpr, ch * dpr, dark), name);
    list.push({ cw, ch, dpr, dark, url: "/" + name });
  }
}
writeFileSync(join(root, "src", "app", "splash.json"), JSON.stringify(list, null, 1) + "\n");
console.log("done", list.length, "splash images");
