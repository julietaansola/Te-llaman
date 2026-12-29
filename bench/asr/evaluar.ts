import { extraerLlamado, type PerfilPaciente } from '../../demo/src/engine/extraer.ts'
import { generarAlerta } from '../../demo/src/engine/alerta.ts'
import type { Condicion } from './audio.ts'

// Etiquetas manuales independientes del reconocedor y de la extracción de destinos.
const destinos: Record<string, string | null> = {
  'j-turno': 'consultorio 3', 'j-fonetica': 'box 2', 'j-preposicion': null,
  'r-turno': 'ventanilla 4', 'r-sin-tilde': 'box 3', 'a-turno': 'consultorio 1',
  'a-sin-tilde': 'piso 2', 'u-turno': 'guardia', 'u-solo-numero': 'box 1', 'c-dieciseis': 'box 5',
}

export type Alerta = { ms: number; destino: string | null }
export type Lectura = { finales: string[]; alerta: Alerta | null }
export type Caso = { id: string; paraElPerfil: boolean }
export type Grupo = { dispositivo: string; condicion: Condicion }

export function procesarFinal(lectura: Lectura, texto: string, perfil: PerfilPaciente, inicioVoz: number) {
  if (!texto.trim()) return
  lectura.finales.push(texto)
  if (lectura.alerta) return
  const r = extraerLlamado(texto, perfil)
  if (r.decision !== 'MATCH') return
  generarAlerta({ ...perfil, destino: r.destino })
  const ms = Math.round(performance.now() - inicioVoz)
  const destino = r.destino ? [r.destino.tipo, r.destino.numero].filter(x => x !== null).join(' ') : null
  lectura.alerta = { ms, destino }
}

export function evaluar(grupo: Grupo, caso: Caso, lectura: Lectura | null) {
  const { id, paraElPerfil } = caso
  if (paraElPerfil && !(id in destinos)) throw new Error('Falta etiqueta de destino: ' + id)
  const alerta = lectura?.alerta
  const resultado = !lectura ? 'no evaluable' : paraElPerfil
    ? alerta ? 'acierto' : 'omisión'
    : alerta ? 'falsa alarma' : 'rechazo'
  return { ...grupo, id, paraElPerfil, resultado, finales: lectura?.finales ?? null,
    latenciaMs: alerta?.ms ?? null, destino: alerta?.destino ?? null,
    esperado: paraElPerfil ? destinos[id] : null }
}

export type Evento = ReturnType<typeof evaluar>

export function resumir(eventos: Evento[]) {
  const grupos = new Map<string, Evento[]>()
  for (const e of eventos) {
    const clave = JSON.stringify([e.dispositivo, e.condicion])
    const lista = grupos.get(clave) ?? []
    if (lista.some(x => x.id === e.id)) throw new Error('Evento duplicado: ' + e.id)
    lista.push(e)
    grupos.set(clave, lista)
  }
  return [...grupos.values()].map(lista => {
    const { dispositivo, condicion } = lista[0]
    const aciertos = lista.filter(e => e.resultado === 'acierto')
    const conDestino = aciertos.filter(e => e.esperado !== null)
    const omisiones = lista.filter(e => e.resultado === 'omisión').length
    const falsas = lista.filter(e => e.resultado === 'falsa alarma').length
    const rechazos = lista.filter(e => e.resultado === 'rechazo').length
    const tiempos = aciertos.map(e => e.latenciaMs!).sort((a, b) => a - b)
    const n = tiempos.length
    const medianaMs = n ? (tiempos[Math.floor((n - 1) / 2)] + tiempos[Math.floor(n / 2)]) / 2 : null
    return { dispositivo, condicion, total: lista.length, noEvaluables: lista.filter(e => e.resultado === 'no evaluable').length,
      aciertos: n, omisiones, positivos: n + omisiones, falsas, rechazos, distractores: falsas + rechazos,
      medianaMs, p95Ms: n ? tiempos[Math.ceil(n * 0.95) - 1] : null,
      destinosExactos: conDestino.filter(e => e.destino === e.esperado).length, conDestino: conDestino.length }
  })
}

export function tabla(filas: ReturnType<typeof resumir>) {
  const tasa = (n: number, d: number) => d ? `${n}/${d} (${(100 * n / d).toFixed(1)} %)` : '—'
  return [
    '| Equipo | Audio | Omisiones | Falsas alarmas | Sin evaluar / total | Destinos exactos entre aciertos con destino | Latencia p50 / p95 (ms) | n |',
    '|---|---|---:|---:|---:|---:|---:|---:|',
    ...filas.map(f => `| ${f.dispositivo} | ${f.condicion} | ${tasa(f.omisiones, f.positivos)} | ${tasa(f.falsas, f.distractores)} | ${f.noEvaluables}/${f.total} | ${tasa(f.destinosExactos, f.conDestino)} | ${f.medianaMs ?? '—'} / ${f.p95Ms ?? '—'} | ${f.aciertos} |`),
  ].join('\n')
}
