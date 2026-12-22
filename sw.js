// ===== 서비스 워커: 앱의 "창고지기" =====
// 하는 일: 앱 파일을 폰·PC 안에 넣어 두었다가, 인터넷이 없어도 꺼내 줌 → 비행기 모드에서도 극락 울림이 열림
// 파일을 고치면 아래 VERSION 숫자를 올려야 새 파일로 바뀜 (창고를 새로 채우라는 신호)
const VERSION = "ullim-v2";   // v2: 아이폰 무음 스위치에서도 소리 나게
const FILES = [
  "./", "index.html", "style.css", "app.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png",
];

// 처음 설치될 때: 앱 파일을 창고에 넣음
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
// 새 버전이 되면: 예전 창고는 비움
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// 파일을 달라고 할 때: 창고에 있으면 바로 주고, 없으면 인터넷에서 가져와 창고에도 넣어 둠 (글꼴 등)
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return res;
    }))
  );
});
