// DSA Expedition service worker. Its only job: let the app be installed, and show a short notice when offline.
// It never caches anything: API answers, pages and personal data always come fresh from the network.
const OFFLINE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title>
<body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#14121c;color:#f4ecd2;font:16px system-ui,sans-serif;text-align:center">
<div><p style="font-size:20px;font-weight:700">You're offline</p><p style="opacity:.7">Reconnect and the expedition picks up where you left it.</p>
<button onclick="location.reload()" style="margin-top:8px;padding:10px 18px;border-radius:999px;border:1px solid #d4b06a;background:none;color:#f4ecd2">Try again</button></div></body>`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  // only page loads on this site; everything else (API, assets, other origins) goes straight to the network untouched
  if (r.mode !== 'navigate' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(fetch(r).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
