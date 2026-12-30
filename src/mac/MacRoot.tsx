"use client";

import "os-native-ui/base.css";
import "os-native-ui/macos.css";
import "@/app/globals.css";
import "./mac.css";
import { Native } from "@/components/Native";
import { Providers } from "@/components/Providers";
import MacApp from "./MacApp";

export default function MacRoot({ onReady }: { onReady: () => void }) {
  return (
    <Providers>
      <Native design="macos" accent="#0a72e8" accentDark="#2b8cff" onAccent="#ffffff">
        <MacApp onReady={onReady} />
      </Native>
    </Providers>
  );
}
