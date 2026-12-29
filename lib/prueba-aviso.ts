export const ESPERA_PRUEBA_S = 60
export const PLAZO_RECEPCION_S = 30

export function idPruebaValido(id: unknown): id is string {
  return typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)
}

export function avisoDePrueba(token: string, pruebaId: string) {
  return {
    titulo: 'Prueba de Te llaman',
    cuerpo: 'Es una prueba. No te están llamando. Volvé a la página para confirmar que la viste.',
    url: `/t/${token}`,
    etiqueta: `prueba-${pruebaId}`,
    pruebaId,
  }
}

// Solo servicios de push reales: evita que el servidor haga pedidos a direcciones arbitrarias.
const SERVICIOS_PUSH = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^updates\.push\.services\.mozilla\.com$/]
function servicioConocido(endpoint: string) {
  try { const u = new URL(endpoint); return u.protocol === 'https:' && SERVICIOS_PUSH.some((r) => r.test(u.hostname)) } catch { return false }
}

export function suscripcionValida(sub: unknown): sub is { endpoint: string; keys: { p256dh: string; auth: string } } {
  const s = sub as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
  return typeof s?.endpoint === 'string' && s.endpoint.length < 1000 && servicioConocido(s.endpoint) &&
    typeof s.keys?.p256dh === 'string' && typeof s.keys?.auth === 'string' && s.keys.p256dh.length < 200 && s.keys.auth.length < 100
}

type Resultado = {
  status: number
  respuesta: { error: string } | { aceptada: true; pruebaId: string }
  reintento?: number
}

export async function solicitarPrueba(
  token: string,
  estado: string,
  body: { pruebaId?: unknown; endpoint?: unknown },
  reservar: (token: string) => Promise<{ push_sub: unknown } | null>,
  enviar: (sub: unknown, aviso: ReturnType<typeof avisoDePrueba>) => Promise<'enviado' | 'vencida' | 'error' | 'apagado'>,
): Promise<Resultado> {
  if (estado !== 'esperando') return { status: 409, respuesta: { error: 'turno_inactivo' } }
  if (!idPruebaValido(body.pruebaId) || typeof body.endpoint !== 'string' ||
      body.endpoint.length >= 1000 || !servicioConocido(body.endpoint)) {
    return { status: 400, respuesta: { error: 'prueba_invalida' } }
  }
  const reserva = await reservar(token)
  if (!reserva) return { status: 429, respuesta: { error: 'prueba_no_disponible' }, reintento: ESPERA_PRUEBA_S }
  const sub = reserva.push_sub
  if (!suscripcionValida(sub) || sub.endpoint !== body.endpoint) {
    return { status: 409, respuesta: { error: 'vinculacion_cambio' } }
  }
  const resultado = await enviar(sub, avisoDePrueba(token, body.pruebaId))
  if (resultado !== 'enviado') {
    return { status: resultado === 'vencida' ? 410 : 503, respuesta: { error: resultado } }
  }
  return { status: 202, respuesta: { aceptada: true, pruebaId: body.pruebaId } }
}
