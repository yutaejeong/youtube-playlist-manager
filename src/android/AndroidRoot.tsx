"use client";

import "./android.css";
import { Providers } from "@/components/Providers";
import { AndroidApp } from "./AndroidApp";

export default function AndroidRoot({ onReady }: { onReady: () => void }) {
  return (
    <Providers>
      <AndroidApp onReady={onReady} />
    </Providers>
  );
}
