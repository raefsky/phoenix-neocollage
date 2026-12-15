// Phoenix NeoCollage, versione 0.10.0 (f5e66010c369)
// Tiene una copia dell'app nel browser, così funziona anche senza internet.
// Le foto non passano mai di qui.
const CASSETTO = 'phoenix-f5e66010c369';
const FILE_APP = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icone/icona.svg",
  "icone/phoenix-180.png",
  "icone/phoenix-192.png",
  "icone/phoenix-512.png",
  "icone/phoenix-maskable-512.png",
  "caratteri/jost-latin-400-normal.woff2",
  "caratteri/jost-latin-500-normal.woff2",
  "caratteri/marcellus-latin-400-normal.woff2",
  "caratteri/licenze/jost.txt",
  "caratteri/licenze/marcellus.txt",
  "motore/motore.js",
  "modelli/efficientdet-lite0.bin",
  "modelli/efficientdet-lite0.json",
  "modelli/efficientnet-lite0.bin",
  "modelli/efficientnet-lite0.json",
  "modelli/yunet-2023mar.bin",
  "modelli/yunet-2023mar.json",
  "modelli/licenze/apache-2.0.txt",
  "modelli/licenze/yunet.txt"
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CASSETTO)
      // "reload": i file si prendono dalla rete, mai dalla memoria del browser,
      // che potrebbe dare ancora quelli della versione vecchia
      .then((cassetto) => cassetto.addAll(FILE_APP.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomi) => Promise.all(nomi.filter((n) => n.startsWith('phoenix-') && n !== CASSETTO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  const richiesta = evento.request;
  if (richiesta.method !== 'GET') return;
  const url = new URL(richiesta.url);
  if (url.origin !== self.location.origin) return;
  if (richiesta.mode === 'navigate' && new URL('./', self.location).pathname === url.pathname.replace(/index\.html$/, '')) {
    evento.respondWith(caches.match('./index.html', { ignoreSearch: true }).then((copia) => copia || fetch(richiesta)));
    return;
  }
  evento.respondWith(caches.match(richiesta, { ignoreSearch: true }).then((copia) => copia || fetch(richiesta)));
});
