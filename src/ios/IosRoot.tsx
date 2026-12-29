"use client";

import "os-native-ui/base.css";
import "os-native-ui/ios.css";
import "./ios.css";
import { Native } from "@/components/Native";
import { Providers } from "@/components/Providers";
import { IosApp } from "./IosApp";

export default function IosRoot({ onReady }: { onReady: () => void }) {
  return (
    <Providers>
      <Native design="ios" accent="#f5203e" accentDark="#ff4058" onAccent="#fff">
        <IosApp onReady={onReady} />
      </Native>
    </Providers>
  );
}
