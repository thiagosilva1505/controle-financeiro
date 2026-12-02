const CACHE = 'controle-financeiro-v1';
const CORE = [
  './',
  'index.html',
  'style.css',
  'script.js',
  'logo.png',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png'
];
const CHART_JS = 'https://cdn.jsdelivr.net/npm/chart.js';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    try {
      const resp = await fetch(CHART_JS, { mode: 'no-cors' });
      await cache.put(CHART_JS, resp);
    } catch (e) { /* sem rede agora: o Chart.js entra no cache no primeiro uso */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;

  // Paginas: tenta a rede primeiro (pega atualizacoes) e cai para o cache offline
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put('index.html', fresh.clone());
        return fresh;
      } catch (e) {
        return (await caches.match(req, { ignoreSearch: true })) || (await caches.match('index.html'));
      }
    })());
    return;
  }

  // Demais arquivos: responde do cache e atualiza em segundo plano
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then((resp) => {
      if (resp && (resp.ok || resp.type === 'opaque')) cache.put(req, resp.clone());
      return resp;
    }).catch(() => cached);
    return cached || network;
  })());
});
