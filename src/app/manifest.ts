import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "YouTube 탐색기",
    short_name: "YT 탐색기",
    description: "YouTube 플레이리스트를 Windows 파일 탐색기처럼 관리하세요.",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#0a2a63",
    theme_color: "#0a2a63",
    categories: ["productivity", "entertainment", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/app-tile.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    shortcuts: [
      { name: "내 플레이리스트", short_name: "플레이리스트", url: "/?open=library", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "휴지통", url: "/?open=recycle", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
