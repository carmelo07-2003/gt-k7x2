/* ギター相棒：オフラインでも開けるようにする部品
 * ・画面とプログラム … 通信できる時はいつも最新を取り、だめな時（電車の中など）は前に取ったものを使う
 * ・大きいAIの部品とアイコン … 1回取ったらそれを使う（中身を変えたら下の V を上げる）
 * ・YouTube など外のものには触らない
 */
const V = '2026-12-24';
const CORE = 'gb-core-' + V, BIG = 'gb-big-' + V;
const FILES = ['./', 'index.html', 'engine.js', 'nets.js', 'songkit.js', 'practice.js', 'manifest.webmanifest', 'icons/icon-192.png'];
const isBig = p => /\/(bp\.min\.js|model\/[^/]+|icons\/[^/]+)$/.test(p);

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CORE).then(c => Promise.allSettled(FILES.map(f => c.add(new Request(f, { cache: 'reload' }))))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('gb-') && k !== CORE && k !== BIG).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return;
  if (isBig(u.pathname)) {
    e.respondWith(caches.open(BIG).then(async c => {
      const hit = await c.match(r, { ignoreSearch: true }); if (hit) return hit;
      const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res;
    }));
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CORE), old = () => c.match(r, { ignoreSearch: true }).then(x => x || (r.mode === 'navigate' ? c.match('./') : undefined));
    const net = fetch(r, { cache: 'no-cache' }).then(res => { if (res.ok) c.put(r, res.clone()); return res; });
    // 電波が弱い時は4秒待って、前に取ったものがあればそれを出す
    const slow = new Promise(ok => setTimeout(ok, 4000)).then(old);
    try { return await Promise.race([net, slow.then(x => x || net)]); } catch (err) { return (await old()) || Response.error(); }
  })());
});
