// Bump this version with each hosted release that changes a shell file.
const cacheName = 'my-lists-shell-v5';
const shell = ['./', './index.html', './style.css', './app.js', './model.js', './store.js',
  './icons.js', './tasks.js', './library.js', './nunito.woff2', './icon.svg', './manifest.webmanifest'];
const urls = new Set(shell.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell.map(path => new Request(path, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('my-lists-shell-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  if (!urls.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(url.href)) ?? fetch(event.request)));
});
