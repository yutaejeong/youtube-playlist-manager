import type { Metadata, Viewport } from "next";
import { DETECT_OS } from "@/lib/platform";
import { BOOT_CSS } from "./boot";
import splash from "./splash.json";

export const metadata: Metadata = {
  title: "YouTube 탐색기 — 플레이리스트를 파일처럼 관리하세요",
  description:
    "YouTube 플레이리스트를 파일처럼: 끌어서 놓기, 잘라내기/붙여넣기, 다중 선택, 중복 정리, 휴지통과 실행 취소까지.",
  applicationName: "YouTube 탐색기",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  // iOS 홈 화면에 추가했을 때. 앱이 시계 뒤까지 화면 전체를 그린다.
  // 이때 iOS 26 이후로 페이지가 상태 표시줄만큼 짧아지는 문제는 boot.ts의 min-height가 푼다.
  appleWebApp: {
    capable: true,
    title: "YT 탐색기",
    statusBarStyle: "black-translucent",
    startupImage: splash.map((s) => ({
      url: s.url,
      media: `(device-width: ${s.cw}px) and (device-height: ${s.ch}px) and (-webkit-device-pixel-ratio: ${s.dpr}) and (orientation: ${s.land ? "landscape" : "portrait"})`,
    })),
  },
  formatDetection: { telephone: false },
  other: { "mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: BOOT_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: DETECT_OS }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
