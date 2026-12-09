import 'server-only'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createServerAuth } from '@aws-amplifygen3/auth-js/server'
import { backendUrl, publishableKey } from './env'
import { userDb } from './db'

export interface CookieDeSesion {
  name: string
  value: string
  options: { httpOnly: true; secure: boolean; sameSite: 'lax'; path: '/'; maxAge?: number }
}

/**
 * Inicia sesión (o registra) desde el servidor y devuelve la cookie de sesión del backend
 * para copiarla en la respuesta de la app. Receta de la Amplify skill (backend-sdk-server.md):
 * el nombre de la cookie cambia entre el stack local y el desplegado, así que se toma de la respuesta.
 */
export async function autenticarEnServidor(
  ruta: 'sign-in/email' | 'sign-up/email',
  body: Record<string, string>,
): Promise<{ cookie: CookieDeSesion } | { error: string }> {
  let respuesta: Response
  try {
    respuesta = await fetch(`${backendUrl()}/auth/${ruta}`, {
      method: 'POST',
      headers: {
        apikey: publishableKey(),
        'content-type': 'application/json',
        origin: new URL(backendUrl()).origin,
        'x-amplifygen3-locale': 'es',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    })
  } catch {
    return { error: 'SIN_CONEXION' }
  }
  if (!respuesta.ok) {
    const cuerpo = (await respuesta.json().catch(() => ({}))) as { code?: string }
    return { error: String(cuerpo.code ?? respuesta.status) }
  }
  for (const linea of respuesta.headers.getSetCookie()) {
    const [par, ...atributos] = linea.split(';')
    const nombre = par.slice(0, par.indexOf('=')).trim()
    const valor = par.slice(par.indexOf('=') + 1)
    if (!nombre.endsWith('amplifygen3.session_token') || !valor) continue // variante vieja que se borra
    const maxAge = atributos.find((a) => a.trim().toLowerCase().startsWith('max-age='))?.split('=')[1]
    return {
      cookie: {
        name: nombre,
        value: decodeURIComponent(valor),
        options: { httpOnly: true, secure: nombre.startsWith('__'), sameSite: 'lax', path: '/', maxAge: Number(maxAge) || undefined },
      },
    }
  }
  return { error: 'SIN_COOKIE_DE_SESION' }
}

export async function sesionDelPersonal() {
  const jar = await cookies()
  const auth = createServerAuth({
    baseUrl: `${backendUrl()}/auth`,
    publishableKey: publishableKey(),
    cookies: jar,
  })
  const { data } = await auth.getSession()
  const session = data.session
  if (!session) return null
  return { user: session.user, token: session.access_token, db: userDb(session.access_token) }
}

/** Para páginas y acciones del panel: sin sesión, al formulario de ingreso. */
export async function exigirPersonal() {
  const sesion = await sesionDelPersonal()
  if (!sesion) redirect('/ingresar')
  return sesion
}

/** Cierra la sesión en el backend (best effort) y borra la cookie de la app. */
export async function cerrarSesionLocal() {
  const jar = await cookies()
  const sesion = jar.getAll().filter((c) => c.name.endsWith('amplifygen3.session_token'))
  if (sesion.length) {
    await fetch(`${backendUrl()}/auth/sign-out`, {
      method: 'POST',
      headers: {
        apikey: publishableKey(),
        origin: new URL(backendUrl()).origin,
        'content-type': 'application/json',
        cookie: sesion.map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join('; '),
      },
      body: '{}',
      cache: 'no-store',
    }).catch(() => {})
  }
  for (const c of sesion) jar.delete(c.name)
}
