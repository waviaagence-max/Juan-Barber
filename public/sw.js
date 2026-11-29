const CACHE = 'juan-barber-v10'
const SCOPE = self.registration.scope
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192-v2.png', './icons/apple-touch-icon-v2.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL.map((p) => new URL(p, SCOPE).toString()))).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(new URL('./index.html', SCOPE).toString(), copy))
          return res
        })
        .catch(() => caches.match(new URL('./index.html', SCOPE).toString()))
    )
    return
  }

  if (url.pathname.includes('/assets/') || url.pathname.includes('/icons/') || url.pathname.includes('/splash/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(CACHE).then((c) => c.put(req, copy))
            }
            return res
          })
      )
    )
  }
})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (_) {
    data = { title: 'Juan Barber', body: event.data ? event.data.text() : 'Nueva notificación' }
  }
  const title = data.title || 'Juan Barber'
  const options = {
    body: data.body || '',
    icon: new URL('./icons/icon-192-v2.png', SCOPE).toString(),
    badge: new URL('./icons/icon-192-v2.png', SCOPE).toString(),
    tag: data.tag || undefined,
    data: { path: data.path || '#/admin' },
    timestamp: Date.now()
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = (event.notification.data && event.notification.data.path) || '#/admin'
  const target = new URL(path, SCOPE).toString()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.startsWith(SCOPE) && 'focus' in client) {
          client.postMessage({ type: 'navigate', path })
          return client.focus().then((c) => (c && 'navigate' in c ? c.navigate(target) : c))
        }
      }
      return self.clients.openWindow(target)
    })
  )
})

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      list.forEach((c) => c.postMessage({ type: 'resubscribe' }))
    })
  )
})
