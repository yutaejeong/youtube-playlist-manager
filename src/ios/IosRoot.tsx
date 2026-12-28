"use client";

import "./ios.css";
import { Providers } from "@/components/Providers";
import { IosApp } from "./IosApp";

export default function IosRoot({ onReady }: { onReady: () => void }) {
  return (
    <Providers>
      <IosApp onReady={onReady} />
    </Providers>
  );
}
