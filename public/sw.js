// YouTube 탐색기 서비스 워커
// - 해시가 붙은 정적 파일(/_next/static)·아이콘·글꼴: 캐시 우선 (바뀌지 않으므로)
// - 페이지: 네트워크 우선, 오프라인이면 마지막으로 받은 페이지 (데모 모드는 오프라인에서도 동작)
// - YouTube API·Google 로그인 등 다른 출처 요청은 건드리지 않는다
const CACHE = "ytpm-v2";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

// 서비스 워커가 켜지기 전에 페이지가 받은 파일 (기기에 맞는 번들만 온다)
self.addEventListener("message", (e) => {
  if (e.data?.type !== "cache") return;
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      for (const url of ["/", ...e.data.urls]) {
        if (await cache.match(url)) continue;
        await cache.add(url).catch(() => {});
      }
    })(),
  );
});

const isStatic = (p) =>
  p.startsWith("/_next/static/") || p.startsWith("/icons/") || p.startsWith("/fonts/") || p.startsWith("/splash/") || p === "/icon.svg";

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (isStatic(url.pathname)) {
    e.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      })(),
    );
    return;
  }

  if (req.mode === "navigate") {
    e.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const res = await fetch(req);
          if (res.ok && url.pathname === "/") cache.put("/", res.clone());
          return res;
        } catch {
          return (url.pathname === "/" && (await cache.match("/"))) || Response.error();
        }
      })(),
    );
  }
});
