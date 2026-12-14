// Service worker: installability, web push and the app-icon badge (the web's stand-in for widgets).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : '' };
  }
  const tasks = [
    self.registration.showNotification(data.title || 'Grudados', {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || 'grudados',
      renotify: true,
      vibrate: data.tag === 'thinking' ? [90, 70, 90, 70, 160] : [60],
      data: { url: data.url || '/' },
    }),
  ];
  if (data.badge && self.navigator && self.navigator.setAppBadge) tasks.push(self.navigator.setAppBadge(data.badge).catch(() => {}));
  event.waitUntil(Promise.all(tasks));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin);
  url.searchParams.set('from', 'push');
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if ('focus' in w) {
          w.navigate(url.href);
          return w.focus();
        }
      }
      return self.clients.openWindow(url.href);
    }),
  );
});
