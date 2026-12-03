// 单词美音复习 · 离线缓存（Service Worker）
// 负责把网页本身（index.html）和拍照识别包（ocr/ 文件夹）存到手机里，让断网也能用。
// 新版本由网页自己检查并提示更新；单词数据、词典分卷存在 IndexedDB，不经过这里。
const SHELL_CACHE = 'word-shell-v1';
const INDEX_URL = new URL('index.html', self.registration.scope).href;
const OCR_CACHE = 'word-ocr-v1';            // 识别包：第一次用到时下载，之后从手机里读
const OCR_PREFIX = new URL('ocr/', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(SHELL_CACHE);
      const res = await fetch(INDEX_URL, {cache: 'reload'});
      if (res.ok) await cache.put(INDEX_URL, res);
    } catch (e) { /* 安装时没网也没关系，下次联网打开会再存 */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => (k.startsWith('word-shell-') && k !== SHELL_CACHE) || (k.startsWith('word-ocr-') && k !== OCR_CACHE)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// 打开网页：先用手机里存的版本，没有才去网上拿
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method === 'GET' && req.url.startsWith(OCR_PREFIX)) {
    event.respondWith((async () => {
      const cache = await caches.open(OCR_CACHE);
      const hit = await cache.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) await cache.put(req.url, res.clone());
      return res;
    })());
    return;
  }
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  if (!req.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const hit = await cache.match(INDEX_URL);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) await cache.put(INDEX_URL, res.clone());
      return res;
    } catch (e) {
      return new Response('<meta charset="utf-8"><p style="font:16px sans-serif;padding:24px">现在没有网络，而且这台设备还没有存过单词复习的网页。请联网后打开一次，以后断网也能用。</p>',
        {headers: {'Content-Type': 'text/html; charset=utf-8'}});
    }
  })());
});
