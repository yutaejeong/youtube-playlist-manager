import type { Privacy } from "./types";

/** ISO 8601 duration (PT1H2M3S) → seconds */
export function parseIsoDuration(iso?: string): number | undefined {
  if (!iso) return undefined;
  const m = iso.match(/P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/);
  if (!m) return undefined;
  const [, d, h, mi, s] = m.map((v) => (v ? parseInt(v, 10) : 0));
  return d * 86400 + h * 3600 + mi * 60 + s;
}

export function formatDuration(sec?: number): string {
  if (sec === undefined || sec === null || isNaN(sec)) return "";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function formatTotalDuration(sec: number): string {
  if (!sec) return "0분";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return `${m}분 ${s}초`;
  return `${s}초`;
}

const numberFmt = new Intl.NumberFormat("ko-KR");
export function formatNumber(n?: number): string {
  if (n === undefined || n === null) return "";
  return numberFmt.format(n);
}

export function formatCompact(n?: number): string {
  if (n === undefined || n === null) return "";
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1).replace(/\.0$/, "")}억`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1).replace(/\.0$/, "")}만`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}천`;
  return String(n);
}

export function formatDate(iso?: string | number): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => n.toString().padStart(2, "0");
  const ampm = d.getHours() < 12 ? "오전" : "오후";
  const h12 = d.getHours() % 12 === 0 ? 12 : d.getHours() % 12;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${ampm} ${h12}:${pad(d.getMinutes())}`;
}

export function formatDateShort(iso?: string | number): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
}

export function privacyLabel(p?: Privacy | string): string {
  switch (p) {
    case "public":
      return "공개";
    case "unlisted":
      return "일부 공개";
    case "private":
      return "비공개";
    default:
      return "";
  }
}

/** 한국어 조사 (을/를, 이/가, 은/는, 으로/로) */
export function josa(word: string, pair: "을/를" | "이/가" | "은/는" | "으로/로" | "과/와"): string {
  const last = word.trim().charCodeAt(word.trim().length - 1);
  const [withBatchim, without] = pair.split("/");
  if (last >= 0xac00 && last <= 0xd7a3) {
    const jong = (last - 0xac00) % 28;
    if (pair === "으로/로") return word + (jong === 0 || jong === 8 ? without : withBatchim);
    return word + (jong === 0 ? without : withBatchim);
  }
  // 영문/숫자 등은 받침 여부를 단순 추정
  const lastCh = word.trim().slice(-1).toLowerCase();
  const hasBatchim = /[lmnr0136789]/.test(lastCh);
  if (pair === "으로/로") return word + (hasBatchim && lastCh !== "l" ? withBatchim : without);
  return word + (hasBatchim ? withBatchim : without);
}

/** YouTube URL / ID 텍스트에서 동영상 ID 추출 */
export function extractVideoIds(text: string): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  const push = (id: string) => {
    if (!seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  };
  const re =
    /(?:youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) push(m[1]);
  // 줄 단위로 ID만 적힌 경우
  for (const token of text.split(/[\s,]+/)) {
    if (/^[A-Za-z0-9_-]{11}$/.test(token)) push(token);
  }
  return ids;
}

export function extractPlaylistId(text: string): string | null {
  const m = text.match(/[?&]list=([A-Za-z0-9_-]{10,})/);
  if (m) return m[1];
  const t = text.trim();
  if (/^(PL|UU|LL|FL|OL|RD)[A-Za-z0-9_-]{8,}$/.test(t)) return t;
  return null;
}

export function videoUrl(videoId: string, playlistId?: string) {
  return `https://www.youtube.com/watch?v=${videoId}${playlistId ? `&list=${playlistId}` : ""}`;
}

export function playlistUrl(playlistId: string) {
  return `https://www.youtube.com/playlist?list=${playlistId}`;
}

export function thumbFor(videoId: string) {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function csvEscape(v: unknown): string {
  const s = v === undefined || v === null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFilename(name: string) {
  return name.replace(/[\\/:*?"<>|]+/g, "_").slice(0, 100) || "playlist";
}
