// Funciones puras (sin red ni base de datos), probadas en test/reglas.test.ts.
import type { TurnoPanel } from './types'

/** Fecha local (YYYY-MM-DD) en la zona horaria de la sede: los números se reinician cada día. */
export function diaLocal(fecha: Date, zona: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(fecha)
}

/** Token secreto del turno: 24 bytes aleatorios en base64url (192 bits). */
export function generarToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Buffer.from(bytes).toString('base64url')
}

/** "Guardia Hospital Piñero" -> "guardia-hospital-pinero" */
export function slugDesde(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '')
}

export function limpiarTexto(valor: unknown, max: number): string {
  return String(valor ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

const seg = (a: string | null, b: string | null) =>
  a && b ? Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 1000) : null

function mediana(valores: number[]): number | null {
  if (!valores.length) return null
  const v = [...valores].sort((x, y) => x - y)
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}

export interface Metricas {
  total: number
  esperando: number
  atendidos: number
  ausentes: number
  /** % de llamados que terminaron en "no se presentó". */
  porcentajeAusentes: number | null
  /** Mediana en segundos entre que se llama y la persona toca "Voy en camino". */
  respuestaMediana: number | null
  /** Mediana en segundos entre que se saca el turno y se lo llama. */
  esperaMediana: number | null
  /** Turnos que necesitaron más de un llamado. */
  rellamados: number
}

export function calcularMetricas(turnos: TurnoPanel[]): Metricas {
  const atendidos = turnos.filter((t) => t.estado === 'atendido').length
  const ausentes = turnos.filter((t) => t.estado === 'ausente').length
  const cerrados = atendidos + ausentes
  return {
    total: turnos.length,
    esperando: turnos.filter((t) => t.estado === 'esperando').length,
    atendidos,
    ausentes,
    porcentajeAusentes: cerrados ? Math.round((ausentes / cerrados) * 100) : null,
    respuestaMediana: mediana(turnos.map((t) => seg(t.llamado_at, t.confirmado_at)).filter((x): x is number => x !== null)),
    esperaMediana: mediana(turnos.map((t) => seg(t.creado_at, t.llamado_at)).filter((x): x is number => x !== null)),
    rellamados: turnos.filter((t) => t.llamados > 1).length,
  }
}

export function duracionLegible(segundos: number | null): string {
  if (segundos === null) return '—'
  if (segundos < 60) return `${Math.round(segundos)} s`
  const min = Math.round(segundos / 60)
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${min % 60} min`
}

/** Orden de la cola: primero los llamados (para no olvidarlos), después los que esperan por número. */
export function ordenarCola(turnos: TurnoPanel[]): TurnoPanel[] {
  const peso = { llamado: 0, esperando: 1, atendido: 2, ausente: 3, cancelado: 4 } as const
  return [...turnos].sort((a, b) => peso[a.estado] - peso[b.estado] || a.numero - b.numero)
}

/** Clave de API de una sala: "tl_" + 32 bytes aleatorios. Se guarda solo su hash. */
export function generarClaveApi(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return 'tl_' + Buffer.from(bytes).toString('base64url')
}

export async function hashClave(clave: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clave))
  return Buffer.from(digest).toString('hex')
}

/** "Bearer tl_xxx" -> "tl_xxx", o null si el formato no es válido. */
export function claveDesdeEncabezado(valor: string | null): string | null {
  const m = /^Bearer\s+(tl_[A-Za-z0-9_-]{40,60})\s*$/.exec(valor ?? '')
  return m ? m[1] : null
}
