'use server'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { sacarTurno, sedePorSlug } from '@/lib/turnos'
import { esErrorDeCupo, ipDesdeEncabezados, limpiarTexto, mensajeDeCupo } from '@/lib/reglas'
import { cupoTurnoPorIp } from '@/lib/cupo'

export async function pedirTurno(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const slug = String(form.get('slug') ?? '')
  const sede = await sedePorSlug(slug).catch(() => null)
  if (!sede || !sede.activa) return { error: 'Esta sala no está recibiendo turnos ahora.' }
  const h = await headers()
  const ip = ipDesdeEncabezados(h.get('x-forwarded-for'), h.get('x-real-ip'))
  if (!(await cupoTurnoPorIp(ip))) return { error: mensajeDeCupo('limite_ip') }
  let token: string
  try {
    token = (await sacarTurno(sede.id, limpiarTexto(form.get('alias'), 40), form.get('aviso_visual') === 'si')).token
  } catch (e) {
    if (esErrorDeCupo(e)) {
      return { error: e.codigo === 'tope_dia' ? `${mensajeDeCupo(e.codigo)} Pedile al mostrador que te anote.` : mensajeDeCupo(e.codigo) }
    }
    console.error(e)
    return { error: 'No pudimos darte el número. Esperá unos segundos y probá de nuevo.' }
  }
  ;(await cookies()).set(`tl_${sede.slug}`, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 14 })
  redirect(`/t/${token}`)
}
