"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useDialog } from "@/hooks/ui";
import { resetDemoBackend } from "@/lib/backend";
import { resetDemoData } from "@/lib/backend/demo";
import { sessionAtom } from "@/store/atoms";
import { SettingsDialog } from "./dialogs";

export function useResetDemo() {
  const qc = useQueryClient();
  return () => {
    resetDemoData();
    resetDemoBackend();
    qc.clear();
    window.location.reload();
  };
}

export function useOpenSettings() {
  const dialog = useDialog();
  const mode = useAtomValue(sessionAtom)?.mode ?? "google";
  const reset = useResetDemo();
  return () => dialog((close) => <SettingsDialog close={() => close()} mode={mode} onResetDemo={reset} />);
}
