// Service worker de Te llaman: muestra el aviso push aunque el celular esté bloqueado.
// Igual que rutaDeAviso en lib/reglas.ts: solo un path propio. "//otro" es otro sitio.
function rutaDeAviso(url) {
  return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : '/'
}

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

// El recibo solo vuelve a la pestaña del turno que originó la prueba.
async function notificarPrueba(url, pruebaId) {
  const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  for (const c of ventanas) {
    if (new URL(c.url).pathname === url) c.postMessage({ tipo: 'prueba-recibida', pruebaId })
  }
}

self.addEventListener('push', (event) => {
  let aviso = { titulo: '¡Te llaman!', cuerpo: 'Mirá tu número en Te llaman.', url: '/', etiqueta: 'te-llaman' }
  try { aviso = { ...aviso, ...event.data.json() } } catch {}
  event.waitUntil((async () => {
    const url = rutaDeAviso(aviso.url)
    const pruebaId = aviso.pruebaId
    await self.registration.showNotification(aviso.titulo, {
      body: aviso.cuerpo,
      tag: aviso.etiqueta,
      renotify: true,
      requireInteraction: true,
      vibrate: pruebaId ? [200] : [700, 250, 700, 250, 1200],
      icon: '/icon',
      badge: '/icon',
      data: { url, pruebaId },
      lang: 'es-AR',
    })
    if (pruebaId) return notificarPrueba(url, pruebaId)
    // Si la página está abierta, que consulte ya y muestre la pantalla de llamado.
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    ventanas.forEach((c) => c.postMessage({ tipo: 'te-llaman' }))
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(rutaDeAviso(event.notification.data?.url), self.location.origin).href
  event.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const abierta = ventanas.find((c) => c.url === url)
    if (event.notification.data?.pruebaId) {
      await notificarPrueba(new URL(url).pathname, event.notification.data.pruebaId)
    }
    if (abierta) return abierta.focus()
    return self.clients.openWindow(url)
  })())
})
