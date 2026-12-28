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
  // iOS 홈 화면에 추가했을 때.
  // black-translucent는 iOS 26.1 이후 뷰포트가 상태 표시줄 높이만큼 짧아지고(webkit.org/b/313800) 위쪽이 뿌옇게 덮이며
  // (webkit.org/b/301994), 밝은 화면에서도 시계가 흰색이라 안 보인다. default는 배경색을 따라간다.
  appleWebApp: {
    capable: true,
    title: "YT 탐색기",
    statusBarStyle: "default",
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
