"use client";

import "os-native-ui/base.css";
import "os-native-ui/android.css";
import "./android.css";
import { Native } from "@/components/Native";
import { Providers } from "@/components/Providers";
import { AndroidApp } from "./AndroidApp";

export default function AndroidRoot({ onReady }: { onReady: () => void }) {
  return (
    <Providers>
      <Native design="android" accent="#c00017" accentDark="#ffb3ac">
        <AndroidApp onReady={onReady} />
      </Native>
    </Providers>
  );
}
