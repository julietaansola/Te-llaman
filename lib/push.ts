import 'server-only'
import { PLAZO_RECEPCION_S } from './prueba-aviso'
import * as webpush from 'web-push'

let configurado: boolean | undefined

/** Web Push queda activo solo si están las claves VAPID (ver README). Sin ellas, el aviso llega por consulta periódica. */
function listo(): boolean {
  if (configurado !== undefined) return configurado
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY
  configurado = Boolean(pub && priv)
  if (configurado) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:te-llaman@example.com', pub!, priv!)
  return configurado
}

export function clavePublicaPush(): string | null {
  return listo() ? process.env.VAPID_PUBLIC_KEY! : null
}

export interface AvisoPush {
  titulo: string
  cuerpo: string
  url: string
  etiqueta: string
  pruebaId?: string
}

/** Devuelve 'enviado', 'vencida' (hay que borrar la suscripción) o 'error'/'apagado'. */
export async function enviarPush(suscripcion: unknown, aviso: AvisoPush): Promise<'enviado' | 'vencida' | 'error' | 'apagado'> {
  if (!listo() || !suscripcion) return 'apagado'
  try {
    await webpush.sendNotification(suscripcion as import('web-push').PushSubscription, JSON.stringify(aviso), {
      TTL: aviso.pruebaId ? PLAZO_RECEPCION_S : 600,
      urgency: 'high',
      topic: aviso.etiqueta.slice(0, 32),
    })
    return 'enviado'
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode
    if (status === 404 || status === 410) return 'vencida'
    console.error('web-push', status)
    return 'error'
  }
}
