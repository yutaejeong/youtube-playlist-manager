"use client";

import { useState } from "react";
import { formatDuration } from "@/lib/format";

export function Thumb({ src, duration, off, className = "" }: { src?: string; duration?: number; off?: boolean; className?: string }) {
  const [bad, setBad] = useState<string | null>(null);
  return (
    <span className={`thumb ${className}`} data-off={off || undefined}>
      {src && bad !== src && !off && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBad(src)} />
      )}
      {!!duration && <span className="thumb-time">{formatDuration(duration)}</span>}
    </span>
  );
}
