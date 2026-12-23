import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "YouTube 탐색기 — 플레이리스트를 파일처럼 관리하세요",
  description:
    "YouTube 플레이리스트를 Windows 파일 탐색기처럼: 끌어서 놓기, 잘라내기/붙여넣기, 다중 선택, 중복 정리, 휴지통과 실행 취소까지.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#0b2a5b",
  width: "device-width",
  initialScale: 1,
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
