// Corre el VAD y el matcher que ya usa la demo. No abre red ni micrófono.

import { extraerLlamado } from '../demo/src/engine/extraer.ts'
import { corpusDe, SNR_CI, SNR_COMPLETO, type LlamadoBench } from './corpus.ts'
import { medirClip, mezclar, MIN_HABLA_MS, SEMILLA, sintetizarVoz, VOZ_DBFS } from './sintesis.ts'

export interface Trial {
  id: string
  snrDb: number
  paraElPerfil: boolean
  alerta: boolean
  matcher: 'MATCH' | 'IGNORED'
  motivo: string
  vadHabla: boolean
  vadAntes: boolean
  latenciaDeteccionMs: number | null
  latenciaComputoMs: number
}

export interface FilaSnr {
  snrDb: number
  llamados: number
  aciertos: number
  omisiones: number
  falsasAlarmas: number
  rechazos: number
  /** Aciertos / llamados que sí eran para el perfil. */
  recall: number | null
  /** Falsas alarmas / llamados que no eran para el perfil. */
  falsaAlarma: number | null
  vadEnRuido: number
  latenciaDeteccionMedianaMs: number | null
  latenciaComputoMedianaMs: number | null
}

export interface Informe {
  ci: boolean
  snr: number[]
  trials: Trial[]
  porSnr: FilaSnr[]
  errores: { id: string, snrDb: number, tipo: 'omision' | 'falsa-alarma', matcher: string, motivo: string, vadHabla: boolean }[]
}

function mediana(valores: number[]): number | null {
  if (!valores.length) return null
  const v = [...valores].sort((a, b) => a - b)
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2
}

function razon(num: number, den: number): number | null {
  return den ? num / den : null
}

export function evaluarLlamado(llamado: LlamadoBench, snrDb: number, vozDb = VOZ_DBFS): Trial {
  const t0 = performance.now()
  const voz = sintetizarVoz(llamado.texto, SEMILLA, vozDb)
  const mezcla = mezclar(voz, snrDb)
  const med = medirClip(mezcla)
  const resultado = extraerLlamado(llamado.texto, llamado.perfil)
  const vadHabla = med.hablaMs >= MIN_HABLA_MS
  const alerta = vadHabla && resultado.decision === 'MATCH'
  return {
    id: llamado.id,
    snrDb,
    paraElPerfil: llamado.paraElPerfil,
    alerta,
    matcher: resultado.decision,
    motivo: resultado.motivo,
    vadHabla,
    vadAntes: med.vadAntes,
    latenciaDeteccionMs: med.latenciaMs,
    latenciaComputoMs: performance.now() - t0,
  }
}

export function resumir(trials: Trial[]): FilaSnr[] {
  const snrs = [...new Set(trials.map((t) => t.snrDb))].sort((a, b) => b - a)
  return snrs.map((snrDb) => {
    const grupo = trials.filter((t) => t.snrDb === snrDb)
    const aciertos = grupo.filter((t) => t.paraElPerfil && t.alerta).length
    const omisiones = grupo.filter((t) => t.paraElPerfil && !t.alerta).length
    const falsasAlarmas = grupo.filter((t) => !t.paraElPerfil && t.alerta).length
    const rechazos = grupo.filter((t) => !t.paraElPerfil && !t.alerta).length
    const latencias = grupo.filter((t) => t.paraElPerfil && t.latenciaDeteccionMs !== null).map((t) => t.latenciaDeteccionMs!)
    return {
      snrDb,
      llamados: grupo.length,
      aciertos,
      omisiones,
      falsasAlarmas,
      rechazos,
      recall: razon(aciertos, aciertos + omisiones),
      falsaAlarma: razon(falsasAlarmas, falsasAlarmas + rechazos),
      vadEnRuido: grupo.filter((t) => t.vadAntes).length,
      latenciaDeteccionMedianaMs: mediana(latencias),
      latenciaComputoMedianaMs: mediana(grupo.map((t) => t.latenciaComputoMs)),
    }
  })
}

export function correrBench(ci: boolean, vozDb = VOZ_DBFS): Informe {
  const llamados = corpusDe(ci)
  const snr = ci ? [...SNR_CI] : [...SNR_COMPLETO]
  const trials = snr.flatMap((nivel) => llamados.map((llamado) => evaluarLlamado(llamado, nivel, vozDb)))
  const errores = trials
    .filter((t) => (t.paraElPerfil && !t.alerta) || (!t.paraElPerfil && t.alerta))
    .map((t) => ({
      id: t.id,
      snrDb: t.snrDb,
      tipo: (t.paraElPerfil ? 'omision' : 'falsa-alarma') as 'omision' | 'falsa-alarma',
      matcher: t.matcher,
      motivo: t.motivo,
      vadHabla: t.vadHabla,
    }))
  return { ci, snr, trials, porSnr: resumir(trials), errores }
}

export function tablaMarkdown(informe: Informe): string {
  const pct = (x: number | null) => x === null ? '—' : `${Math.round(x * 1000) / 10}%`
  const ms = (x: number | null) => x === null ? '—' : `${Math.round(x * 10) / 10} ms`
  const lineas = [
    '| SNR | Llamados | Aciertos | Omisiones | Falsas alarmas | Rechazos | Recall | Falsa alarma | VAD ya activo en el ruido | Latencia de detección | Latencia de cómputo |',
    '|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ]
  for (const f of informe.porSnr) {
    lineas.push(`| ${f.snrDb} dB | ${f.llamados} | ${f.aciertos} | ${f.omisiones} | ${f.falsasAlarmas} | ${f.rechazos} | ${pct(f.recall)} | ${pct(f.falsaAlarma)} | ${f.vadEnRuido} | ${ms(f.latenciaDeteccionMedianaMs)} | ${ms(f.latenciaComputoMedianaMs)} |`)
  }
  return lineas.join('\n')
}
