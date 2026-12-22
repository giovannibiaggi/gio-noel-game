// Service worker: guarda o jogo no aparelho para abrir rápido e funcionar sem internet.
// Ao adicionar ou remover arquivos da lista, troque o número da versão.
const CACHE = 'gio-noel-v11';
const FILES = [
  './',
  'index.html',
  'style.css',
  'scenes.js',
  'cutscenes.js',
  'game.js',
  'audio.js',
  'manifest.webmanifest',
  'assets/gio_noel.png',
  'assets/doutor_varicocele.png',
  'assets/ze_duende.png',
  'assets/irma_duende.png',
  'assets/dmec_logo_8bit.png',
  'assets/voz_bom_guri.mp3',
  'assets/voz_presente.mp3',
  'assets/fonts/jersey10.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Responde do cache na hora e busca a versão nova em segundo plano
// (uma atualização do site aparece na próxima vez que o jogo for aberto)
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then((cache) => cache.match(req, { ignoreSearch: true }).then((hit) => {
      const fresh = fetch(req)
        .then((res) => { if (res.ok) cache.put(req, res.clone()); return res; })
        .catch(() => hit);
      return hit || fresh;
    })),
  );
});
