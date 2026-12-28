"use client";

import { useAtom, useAtomValue, useStore } from "jotai";
import { useEffect } from "react";
import { snapAssistAtom, snapBarAtom, snapPreviewAtom, windowsAtom, type SnapRect, type WinId } from "@/store/atoms";
import { LAYOUTS } from "./drag";
import { topZ } from "./nav";
import { useWindowMeta } from "./winMeta";

const pct = (v: number) => `${+(v * 100).toFixed(4)}%`;
const GAP = 6;

/** 레이아웃 미니어처 묶음. 각 칸을 누르면 그 자리로 스냅 */
export function SnapLayouts({
  onPick,
  hover,
  compact,
}: {
  onPick?: (zone: SnapRect, layout: SnapRect[]) => void;
  /** 강조할 칸 "레이아웃:칸" */
  hover?: string | null;
  compact?: boolean;
}) {
  const W = compact ? 76 : 92;
  const H = compact ? 46 : 56;
  return (
    <div className="grid grid-cols-3 gap-2" style={{ width: W * 3 + 16 }}>
      {LAYOUTS.map((layout, li) => (
        <div key={li} className="relative rounded-[6px] border border-[var(--stroke-2)] p-[3px]" style={{ width: W, height: H }}>
          <div className="relative h-full w-full">
            {layout.map((z, zi) => {
              const on = hover === `${li}:${zi}`;
              return (
                <button
                  key={zi}
                  data-snap-zone={`${li}:${zi}`}
                  aria-label={`레이아웃 ${li + 1}의 ${zi + 1}번째 칸`}
                  className={`absolute rounded-[3px] border transition-colors ${
                    on
                      ? "border-transparent bg-[var(--accent)]"
                      : "border-[var(--stroke-2)] bg-[var(--hover)] hover:border-transparent hover:bg-[var(--accent)]"
                  }`}
                  style={{
                    left: `calc(${pct(z.x)} + 1.5px)`,
                    top: `calc(${pct(z.y)} + 1.5px)`,
                    width: `calc(${pct(z.w)} - 3px)`,
                    height: `calc(${pct(z.h)} - 3px)`,
                  }}
                  onClick={() => onPick?.(z, layout)}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** 끄는 동안 보이는 스냅 미리보기 사각형 */
function SnapPreview() {
  const z = useAtomValue(snapPreviewAtom);
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute rounded-[8px] border transition-all duration-200 ease-[cubic-bezier(.1,.9,.2,1)]"
      style={{
        left: z ? `calc(${pct(z.x)} + ${GAP}px)` : "50%",
        top: z ? `calc(${pct(z.y)} + ${GAP}px)` : "50%",
        width: z ? `calc(${pct(z.w)} - ${GAP * 2}px)` : 0,
        height: z ? `calc(${pct(z.h)} - ${GAP * 2}px)` : 0,
        opacity: z ? 1 : 0,
        background: "rgba(255,255,255,.18)",
        borderColor: "rgba(255,255,255,.55)",
        boxShadow: "0 8px 32px rgba(0,0,0,.18), inset 0 0 0 1px rgba(0,0,0,.06)",
        backdropFilter: "blur(24px) saturate(150%)",
        WebkitBackdropFilter: "blur(24px) saturate(150%)",
      }}
    />
  );
}

/** 위쪽 가운데로 끌면 내려오는 스냅 레이아웃 막대 */
function SnapBar() {
  const bar = useAtomValue(snapBarAtom);
  if (!bar) return null;
  return (
    <div
      data-snap-bar
      className="menu !absolute left-1/2 top-2 -translate-x-1/2 !p-2"
      style={{ animation: "snapbar-in .2s cubic-bezier(.1,.9,.2,1)" }}
    >
      <SnapLayouts hover={bar.hover} compact />
    </div>
  );
}

function AssistCard({ id, zone, onPick }: { id: WinId; zone: SnapRect; onPick: (id: WinId) => void }) {
  const meta = useWindowMeta(id);
  return (
    <button
      className="flex w-[220px] flex-col overflow-hidden rounded-[8px] text-left transition-transform hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
      style={{ background: "var(--chrome-solid)", boxShadow: "var(--shadow-menu)" }}
      onClick={() => onPick(id)}
      aria-label={`${meta.title} 창을 이 자리에 배치`}
      data-zone={`${zone.x},${zone.y}`}
    >
      <span className="flex h-8 items-center gap-2 px-2.5 text-[12px]">
        {meta.icon}
        <span className="truncate">{meta.title}</span>
      </span>
      <span className="flex h-[110px] items-center justify-center" style={{ background: "var(--surface)" }}>
        <span className="scale-[2.2] opacity-80">{meta.icon}</span>
      </span>
    </button>
  );
}

/** 스냅 지원: 한 창을 스냅한 뒤 남은 자리를 다른 창으로 채운다 */
function SnapAssist() {
  const [assist, setAssist] = useAtom(snapAssistAtom);
  const wins = useAtomValue(windowsAtom);
  const store = useStore();
  useEffect(() => {
    if (!assist) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAssist(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [assist, setAssist]);
  if (!assist) return null;
  const zone = assist.zones[0];
  const candidates = Object.keys(wins)
    .filter((id) => !assist.placed.includes(id) && wins[id].open && !wins[id].min)
    .sort((a, b) => wins[b].z - wins[a].z);
  if (!zone || !candidates.length) return null;

  const pick = (id: WinId) => {
    store.set(windowsAtom, (w) => ({ ...w, [id]: { ...w[id], max: false, snap: zone, z: topZ(w) + 1 } }));
    const zones = assist.zones.slice(1);
    const placed = [...assist.placed, id];
    const more = Object.keys(wins).some((k) => !placed.includes(k) && wins[k].open && !wins[k].min);
    setAssist(zones.length && more ? { zones, placed } : null);
  };

  return (
    <div className="absolute inset-0" style={{ zIndex: 2 }} onPointerDown={() => setAssist(null)}>
      <div
        className="anim-fade absolute flex flex-wrap content-center items-center justify-center gap-4 overflow-auto rounded-[8px] border p-6"
        style={{
          left: `calc(${pct(zone.x)} + ${GAP}px)`,
          top: `calc(${pct(zone.y)} + ${GAP}px)`,
          width: `calc(${pct(zone.w)} - ${GAP * 2}px)`,
          height: `calc(${pct(zone.h)} - ${GAP * 2}px)`,
          background: "rgba(20,30,50,.28)",
          borderColor: "rgba(255,255,255,.35)",
          backdropFilter: "blur(30px) saturate(140%)",
          WebkitBackdropFilter: "blur(30px) saturate(140%)",
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {candidates.map((id) => (
          <AssistCard key={id} id={id} zone={zone} onPick={pick} />
        ))}
      </div>
    </div>
  );
}

/** 바탕 화면 위에 겹치는 스냅 관련 표시 */
export function SnapOverlays() {
  return (
    <div data-desktop-overlay className="pointer-events-none absolute inset-0" style={{ zIndex: 1_000_000 }}>
      <SnapPreview />
      <div className="pointer-events-auto">
        <SnapBar />
      </div>
      <div className="pointer-events-auto">
        <SnapAssist />
      </div>
    </div>
  );
}
