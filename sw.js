/* Service Worker — يتيح عمل كناشي دون إنترنت */
const CACHE = 'kanashi-v29';
const LOCAL = ['./', 'index.html', 'home.html', 'students.html', 'groups.html', 'subs.html', 'analytics.html',
  'jd.html', 'pdf.html', 'backup.html', 'cards.html', 'docs.html', 'teachers.html', 'rooms.html', 'director.html', 'parents.html', 'center.js', 'profile.js', 'icons.css', 'updates.html', 'updates.js', 'settings.html', 'contact.js', 'center.css', 'theme.js', 'guard.js', 'i18n.js', 'i18n-fr.js', 'receipt.html', 'renewals.html', 'receipts.js', 'lock.js', 'lock.html', 'pdfkit.js', 'secretary.html', 'scan.html', 'qr.js', 'license.js', 'pwa.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
const CDN_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com', 'www.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(LOCAL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // مكتبات وخطوط خارجية: من الذاكرة أولاً ثم الشبكة (وتُحفظ للمرة القادمة)
  if (CDN_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }

  // ملفات التطبيق: الشبكة أولاً (لتصل التحديثات) ثم الذاكرة عند انقطاع الإنترنت
  if (url.origin === location.origin) {
    e.respondWith(fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))));
  }
});
