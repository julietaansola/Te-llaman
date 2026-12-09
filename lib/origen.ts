import 'server-only'
import { headers } from 'next/headers'

/** La URL pública de la app, tal como llegó el pedido (sirve igual en local y desplegada). */
export async function origenPublico(): Promise<string> {
  if (process.env.TE_LLAMAN_URL) return process.env.TE_LLAMAN_URL.replace(/\/$/, '')
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')
  return `${proto}://${host}`
}
