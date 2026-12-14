// Voz y ruido de sala generados por este archivo (MIT). No hay grabaciones ni muestras de terceros.
// La forma de onda no pretende ser inteligible: el VAD del producto mira energía, y el texto
// de referencia es el que se sintetiza. Semilla fija para que la corrida se repita bit a bit.

import { dbDesdeRms, esHabla, UMBRAL_DB } from '../demo/src/engine/vad.ts'

export const HZ = 16_000
export const SEMILLA = 0x541a5
/** RMS de la voz activa, en dBFS, antes de sumar el ruido. */
export const VOZ_DBFS = -28
/** Hay que acumular este tiempo sobre el umbral para dar la ventana por hablada. */
export const MIN_HABLA_MS = 100
const PREFIJO_S = 0.35
const COLEO_S = 0.35

const FORMANTES: Record<string, [number, number, number]> = {
  a: [700, 1200, 2500],
  e: [450, 1800, 2500],
  i: [320, 2200, 3000],
  o: [450, 900, 2400],
  u: [320, 750, 2200],
}

const SONORA = new Set('aeioumnñlr')

export function aleatorio(semilla: number): () => number {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function rosa(rng: () => number): () => number {
  let b0 = 0, b1 = 0, b2 = 0
  return () => {
    const blanco = rng() * 2 - 1
    b0 = 0.99765 * b0 + blanco * 0.0990460
    b1 = 0.96300 * b1 + blanco * 0.2965164
    b2 = 0.57000 * b2 + blanco * 1.0526913
    return b0 + b1 + b2 + blanco * 0.1848
  }
}

function agregar(destino: number[], n: number, fn: (i: number) => number): void {
  for (let i = 0; i < n; i++) destino.push(fn(i))
}

/** Onda de la frase, sin ruido y sin el silencio de los costados. */
export function sintetizarVoz(texto: string, semilla = SEMILLA, vozDb = VOZ_DBFS): Float32Array {
  const plano = texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const muestras: number[] = []
  let fase = 0
  const f0 = 165
  for (const ch of plano) {
    if (ch === ' ' || ch === ',' || ch === '.') {
      agregar(muestras, Math.floor(HZ * 0.07), () => 0)
      continue
    }
    const vocal = FORMANTES[ch]
    const n = Math.floor(HZ * (vocal ? 0.11 : 0.045))
    const sonora = SONORA.has(ch)
    for (let i = 0; i < n; i++) {
      const env = Math.sin(Math.PI * i / n)
      fase += (2 * Math.PI * f0) / HZ
      if (vocal) {
        const arm = Math.sin(fase) * 0.55 + Math.sin(2 * fase) * 0.25 + Math.sin(3 * fase) * 0.12
        const f1 = Math.sin(2 * Math.PI * vocal[0] * i / HZ)
        const f2 = Math.sin(2 * Math.PI * vocal[1] * i / HZ) * 0.35
        muestras.push(env * arm * (0.65 + 0.35 * f1 + f2))
      } else if (sonora) {
        muestras.push(env * Math.sin(fase) * 0.35)
      } else {
        const ruido = Math.sin(fase * 7.3 + ch.charCodeAt(0)) * env
        muestras.push(ruido * 0.4)
      }
    }
  }
  const cruda = Float32Array.from(muestras)
  let energia = 0
  let usados = 0
  for (const x of cruda) {
    if (Math.abs(x) < 1e-4) continue
    energia += x * x
    usados++
  }
  const rms = usados ? Math.sqrt(energia / usados) : 1
  const objetivo = 10 ** (vozDb / 20)
  const ganancia = objetivo / rms
  for (let i = 0; i < cruda.length; i++) cruda[i] = (cruda[i] ?? 0) * ganancia
  return cruda
}

export interface Mezcla {
  pcm: Float32Array
  hz: number
  /** Primer sample de la voz. */
  inicioHabla: number
  finHabla: number
  snrDb: number
}

export function mezclar(voz: Float32Array, snrDb: number, semilla = SEMILLA): Mezcla {
  const prefijo = Math.floor(HZ * PREFIJO_S)
  const coleo = Math.floor(HZ * COLEO_S)
  const total = prefijo + voz.length + coleo
  const rng = aleatorio(semilla + Math.round(snrDb * 10) + voz.length)
  const fuente = rosa(rng)
  const ruido = new Float32Array(total)
  for (let i = 0; i < total; i++) ruido[i] = fuente()
  let eRuido = 0
  for (let i = 0; i < voz.length; i++) eRuido += (ruido[prefijo + i] ?? 0) ** 2
  const rmsRuido = Math.sqrt(eRuido / voz.length) || 1
  let eVoz = 0
  for (const x of voz) eVoz += x * x
  const rmsVoz = Math.sqrt(eVoz / voz.length) || 1
  const escala = rmsVoz / (rmsRuido * 10 ** (snrDb / 20))
  const pcm = new Float32Array(total)
  for (let i = 0; i < total; i++) {
    const v = i >= prefijo && i < prefijo + voz.length ? (voz[i - prefijo] ?? 0) : 0
    pcm[i] = v + (ruido[i] ?? 0) * escala
  }
  return { pcm, hz: HZ, inicioHabla: prefijo, finHabla: prefijo + voz.length, snrDb }
}

export interface MedicionClip {
  hablaMs: number
  ruidoMs: number
  /** Milisegundos desde el inicio de la voz hasta el primer frame sobre el umbral. null si no hubo. */
  latenciaMs: number | null
  /** El umbral ya estaba cruzado en el silencio previo. */
  vadAntes: boolean
  umbralDb: number
}

export function medirClip(mezcla: Mezcla, umbral = UMBRAL_DB): MedicionClip {
  const ventana = Math.floor(mezcla.hz * 0.02)
  const paso = Math.floor(mezcla.hz * 0.01)
  let hablaMs = 0
  let ruidoMs = 0
  let latenciaMs: number | null = null
  let vadAntes = false
  const frameMs = (paso / mezcla.hz) * 1000
  for (let i = 0; i + ventana <= mezcla.pcm.length; i += paso) {
    let e = 0
    for (let k = 0; k < ventana; k++) e += (mezcla.pcm[i + k] ?? 0) ** 2
    const db = dbDesdeRms(Math.sqrt(e / ventana))
    const centro = i + ventana / 2
    const enVoz = centro >= mezcla.inicioHabla && centro < mezcla.finHabla
    if (!esHabla(db, umbral)) continue
    if (enVoz) {
      hablaMs += frameMs
      if (latenciaMs === null && hablaMs >= MIN_HABLA_MS) {
        latenciaMs = ((centro - mezcla.inicioHabla) / mezcla.hz) * 1000
      }
    } else {
      ruidoMs += frameMs
      if (centro < mezcla.inicioHabla) vadAntes = true
    }
  }
  return {
    hablaMs: Math.round(hablaMs),
    ruidoMs: Math.round(ruidoMs),
    latenciaMs: latenciaMs === null ? null : Math.max(0, Math.round(latenciaMs)),
    vadAntes,
    umbralDb: umbral,
  }
}
