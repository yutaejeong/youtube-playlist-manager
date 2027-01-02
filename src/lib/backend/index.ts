import { getAccessToken } from "../auth";
import { DemoBackend } from "./demo";
import { GoogleBackend } from "./google";
import type { Backend } from "./types";

let google: GoogleBackend | null = null;
let demo: DemoBackend | null = null;
let authErrorHandler: () => void = () => {};

export function setAuthErrorHandler(fn: () => void) {
  authErrorHandler = fn;
}

export function getBackend(mode: "google" | "demo"): Backend {
  if (mode === "demo") {
    if (!demo) demo = new DemoBackend();
    return demo;
  }
  if (!google) {
    google = new GoogleBackend(
      getAccessToken,
      () => authErrorHandler(),
    );
  }
  return google;
}

export function resetDemoBackend() {
  demo = null;
}
