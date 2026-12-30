"use client";

import "os-native-ui/base.css";
import "os-native-ui/windows.css";
import "@/app/globals.css";
import { Native } from "@/components/Native";
import App from "./App";
import { Providers } from "./Providers";

export default function WindowsRoot({ onReady }: { onReady: () => void }) {
  return (
    <Providers>
      <Native design="windows" accent="#005fb8" accentDark="#60cdff">
        <App onReady={onReady} />
      </Native>
    </Providers>
  );
}
