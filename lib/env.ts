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
