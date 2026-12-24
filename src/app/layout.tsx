import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";
import splash from "./splash.json";

export const metadata: Metadata = {
  title: "YouTube 탐색기 — 플레이리스트를 파일처럼 관리하세요",
  description:
    "YouTube 플레이리스트를 Windows 파일 탐색기처럼: 끌어서 놓기, 잘라내기/붙여넣기, 다중 선택, 중복 정리, 휴지통과 실행 취소까지.",
  applicationName: "YouTube 탐색기",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  // iOS 홈 화면에 추가했을 때: 전체 화면 + 상태 표시줄 위로 바탕 화면이 비치게
  appleWebApp: {
    capable: true,
    title: "YT 탐색기",
    statusBarStyle: "black-translucent",
    startupImage: splash.map((s) => ({
      url: s.url,
      media: `(device-width: ${s.cw}px) and (device-height: ${s.ch}px) and (-webkit-device-pixel-ratio: ${s.dpr}) and (orientation: portrait) and (prefers-color-scheme: ${s.dark ? "dark" : "light"})`,
    })),
  },
  formatDetection: { telephone: false },
  other: { "mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  themeColor: "#0a2a63",
  colorScheme: "dark light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
