// Service worker de Te llaman: muestra el aviso push aunque el celular esté bloqueado.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let aviso = { titulo: '¡Te llaman!', cuerpo: 'Mirá tu número en Te llaman.', url: '/', etiqueta: 'te-llaman' }
  try { aviso = { ...aviso, ...event.data.json() } } catch {}
  event.waitUntil((async () => {
    await self.registration.showNotification(aviso.titulo, {
      body: aviso.cuerpo,
      tag: aviso.etiqueta,
      renotify: true,
      requireInteraction: true,
      vibrate: [700, 250, 700, 250, 1200],
      icon: '/icon',
      badge: '/icon',
      data: { url: aviso.url },
      lang: 'es-AR',
    })
    // Si la página está abierta, que consulte ya y muestre la pantalla de llamado.
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    ventanas.forEach((c) => c.postMessage({ tipo: 'te-llaman' }))
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const abierta = ventanas.find((c) => c.url === url)
    if (abierta) return abierta.focus()
    return self.clients.openWindow(url)
  })())
})
