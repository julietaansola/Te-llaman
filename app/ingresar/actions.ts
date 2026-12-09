'use server'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { autenticarEnServidor, cerrarSesionLocal } from '@/lib/auth'
import { codigoRegistro } from '@/lib/env'
import { cupoIngreso } from '@/lib/cupo'
import { codigosCoinciden, ipDesdeEncabezados, limpiarTexto, modoDeRegistro } from '@/lib/reglas'

const MENSAJES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'El correo o la contraseña no coinciden.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Ya existe una cuenta con ese correo. Probá ingresar.',
  USER_ALREADY_EXISTS: 'Ya existe una cuenta con ese correo. Probá ingresar.',
  PASSWORD_TOO_SHORT: 'La contraseña tiene que tener al menos 8 caracteres.',
  INVALID_EMAIL: 'Revisá el correo: parece que no está bien escrito.',
  SIN_CONEXION: 'No pudimos conectarnos con el servidor. Probá de nuevo en unos segundos.',
  DEMASIADOS_INTENTOS: 'Demasiados intentos. Esperá un rato y probá de nuevo.',
  REGISTRO_CERRADO: 'El registro está cerrado. Si ya tenés cuenta, ingresá.',
  CODIGO_INVALIDO: 'El código de registro no coincide.',
}

export type Estado = { error?: string }

export async function ingresar(_prev: Estado, form: FormData): Promise<Estado> {
  const modo = form.get('modo') === 'registro' ? 'registro' : 'ingreso'
  const email = limpiarTexto(form.get('email'), 200).toLowerCase()
  const password = String(form.get('password') ?? '')
  const nombre = limpiarTexto(form.get('nombre'), 80) || email.split('@')[0]
  if (!email || !password) return { error: 'Completá el correo y la contraseña.' }

  const registro = modoDeRegistro(codigoRegistro())
  if (modo === 'registro' && registro === 'cerrado') return { error: MENSAJES.REGISTRO_CERRADO }
  const h = await headers()
  const ip = ipDesdeEncabezados(h.get('x-forwarded-for'), h.get('x-real-ip'))
  if (!(await cupoIngreso(ip, email))) return { error: MENSAJES.DEMASIADOS_INTENTOS }
  if (modo === 'registro' && registro === 'codigo' && !codigosCoinciden(codigoRegistro(), String(form.get('codigo') ?? '').trim().slice(0, 80))) {
    return { error: MENSAJES.CODIGO_INVALIDO }
  }

  if (modo === 'registro') {
    const alta = await autenticarEnServidor('sign-up/email', { email, password, name: nombre })
    if ('error' in alta && alta.error !== 'SIN_COOKIE_DE_SESION') return { error: MENSAJES[alta.error] ?? `No se pudo crear la cuenta (${alta.error}).` }
    if ('cookie' in alta) {
      ;(await cookies()).set(alta.cookie.name, alta.cookie.value, alta.cookie.options)
      redirect('/panel')
    }
  }
  const r = await autenticarEnServidor('sign-in/email', { email, password })
  if ('error' in r) return { error: MENSAJES[r.error] ?? `No se pudo ingresar (${r.error}).` }
  ;(await cookies()).set(r.cookie.name, r.cookie.value, r.cookie.options)
  redirect('/panel')
}

export async function salir() {
  await cerrarSesionLocal()
  redirect('/')
}
