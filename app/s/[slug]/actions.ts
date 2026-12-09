'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { sacarTurno, sedePorSlug } from '@/lib/turnos'
import { limpiarTexto } from '@/lib/reglas'

export async function pedirTurno(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const slug = String(form.get('slug') ?? '')
  const sede = await sedePorSlug(slug).catch(() => null)
  if (!sede || !sede.activa) return { error: 'Esta sala no está recibiendo turnos ahora.' }
  let token: string
  try {
    token = (await sacarTurno(sede.id, limpiarTexto(form.get('alias'), 40), form.get('aviso_visual') === 'si')).token
  } catch (e) {
    console.error(e)
    return { error: 'No pudimos darte el número. Esperá unos segundos y probá de nuevo.' }
  }
  ;(await cookies()).set(`tl_${sede.slug}`, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 14 })
  redirect(`/t/${token}`)
}
