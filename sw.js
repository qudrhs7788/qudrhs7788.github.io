/* 오프라인에서도 마지막으로 본 페이지가 열리게 한다. 항상 새 내용을 먼저 받아오고, 실패할 때만 저장본을 쓴다. */
const CACHE = "site-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    /* 페이지(HTML)는 브라우저 임시 저장본을 쓰지 않고 서버에 새 내용이 있는지 매번 확인한다 */
    fetch(req, req.mode === "navigate" ? { cache: "no-cache" } : {}).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match("/")))
  );
});
