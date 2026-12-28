/**
 * YouTube Data API 일일 할당량(기본 10,000 단위)은 태평양 시간 자정에 초기화됩니다.
 * 앱에서 사용한 단위를 브라우저에 기록해 대략적인 사용량을 보여줍니다.
 */
export const DAILY_QUOTA = 10_000;

export const QUOTA_COST = {
  list: 1,
  write: 50,
} as const;

type QuotaMode = "google" | "demo";
const keyFor = (mode: QuotaMode) => (mode === "demo" ? "ytpm-quota-demo" : "ytpm-quota");
type Listener = (used: number, mode: QuotaMode) => void;
const listeners = new Set<Listener>();

function ptDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
  }).format(new Date());
}

function read(mode: QuotaMode): { date: string; used: number } {
  try {
    const raw = localStorage.getItem(keyFor(mode));
    if (raw) {
      const v = JSON.parse(raw);
      if (v.date === ptDate()) return v;
    }
  } catch {}
  return { date: ptDate(), used: 0 };
}

export function getQuotaUsed(mode: QuotaMode = "google"): number {
  if (typeof window === "undefined") return 0;
  return read(mode).used;
}

/** 데모 모드의 사용량은 실제 계정 할당량과 따로 기록합니다. */
export function addQuota(units: number, mode: QuotaMode = "google") {
  if (typeof window === "undefined") return;
  const v = read(mode);
  v.used += units;
  localStorage.setItem(keyFor(mode), JSON.stringify(v));
  listeners.forEach((l) => l(v.used, mode));
}

export function subscribeQuota(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** 다음 초기화까지 남은 시간(ms) */
export function msUntilQuotaReset(): number {
  const now = new Date();
  const pt = new Date(now.toLocaleString("en-US", { timeZone: "America/Los_Angeles" }));
  const next = new Date(pt);
  next.setHours(24, 0, 0, 0);
  return next.getTime() - pt.getTime();
}
