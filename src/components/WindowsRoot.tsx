"use client";

import "@/app/globals.css";
import App from "./App";
import { Providers } from "./Providers";

export default function WindowsRoot({ onReady }: { onReady: () => void }) {
  return (
    <Providers>
      <App onReady={onReady} />
    </Providers>
  );
}
