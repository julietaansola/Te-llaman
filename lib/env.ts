// Variables que Amplify inyecta en el build y en el servidor (y `aws amplifygen3 local run` en local).
export function backendUrl(): string {
  const v = process.env.AMPLIFY_BACKEND_URL
  if (!v) throw new Error('Falta AMPLIFY_BACKEND_URL: corré la app con `aws amplifygen3 local run` o desplegala con `aws amplifygen3 deploy`.')
  return v.replace(/\/$/, '')
}

export function publishableKey(): string {
  const v = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  if (!v) throw new Error('Falta AMPLIFY_BACKEND_PUBLISHABLE_KEY.')
  return v
}

/** Zona horaria con la que se numeran los turnos del día (se reinician a la medianoche local). */
export const ZONA_HORARIA = process.env.TE_LLAMAN_TZ || 'America/Argentina/Buenos_Aires'

function enteroPositivo(nombre: string, porDefecto: number): number {
  const crudo = process.env[nombre]
  if (!crudo?.trim()) return porDefecto
  const n = Number(crudo)
  return Number.isInteger(n) && n > 0 ? n : porDefecto
}

/** Números por hora desde la misma IP, en el formulario público. */
export function limiteTurnosPorIp(): number {
  return enteroPositivo('TE_LLAMAN_LIMITE_IP', 8)
}

/** Números por sala y por día (formulario, mostrador y API). */
export function topeTurnosPorDia(): number {
  return enteroPositivo('TE_LLAMAN_TOPE_DIA', 500)
}

/**
 * Alta de personal. Vacío: sigue abierta. "cerrado": no se crean cuentas.
 * Cualquier otro valor es el código que hay que escribir al crear la cuenta.
 */
export function codigoRegistro(): string {
  return (process.env.TE_LLAMAN_CODIGO_REGISTRO ?? '').trim()
}
