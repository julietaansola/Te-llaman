// VAD por energía. El umbral y la conversión a dB se prueban sin micrófono.
// El navegador mide el AnalyserNode con estas mismas funciones y descarta cada frame.

export const UMBRAL_DB = -45

export function dbDesdeRms(rms: number): number {
  if (!(rms > 0.00001)) return -90
  return Math.max(-90, Math.min(0, 20 * Math.log10(rms)))
}

export function esHabla(db: number, umbral = UMBRAL_DB): boolean {
  return db >= umbral
}

/** Onda de voz sintética, determinista (sin Math.random), para la sala simulada. */
export function sintetico(t: number, dur: number): number {
  if (dur <= 0) return 0
  const env = Math.sin(Math.PI * Math.min(1, Math.max(0, t / dur)))
  const silabas = 0.45 + 0.55 * Math.max(0, Math.sin(2 * Math.PI * 2.6 * t))
  const tono = Math.sin(2 * Math.PI * 170 * t) * 0.55
    + Math.sin(2 * Math.PI * 340 * t) * 0.25
    + Math.sin(2 * Math.PI * 510 * t) * 0.12
  return Math.max(-1, Math.min(1, env * silabas * tono * 1.6))
}

export interface MedicionVad {
  speechMs: number
  peakDb: number
  thresholdDb: number
  duracionMs: number
}

export function duracionSimulada(frase: string): number {
  const palabras = frase.split(/\s+/).filter(Boolean).length
  return Math.min(4200, Math.max(1400, palabras * 280))
}

export function medirOndaSintetica(frase: string): MedicionVad {
  const duracionMs = duracionSimulada(frase)
  const dur = duracionMs / 1000
  const paso = 1 / 60
  let speech = 0
  let peak = -90
  for (let t = 0; t < dur; t += paso) {
    const db = dbDesdeRms(Math.abs(sintetico(t, dur)) / Math.SQRT2)
    if (db > peak) peak = db
    if (esHabla(db)) speech += paso * 1000
  }
  return { speechMs: Math.round(speech), peakDb: Math.round(peak), thresholdDb: UMBRAL_DB, duracionMs }
}
