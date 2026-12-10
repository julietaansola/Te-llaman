// Estado de la sala QR. Corre en el navegador, sin el backend de Amplify: es la maqueta del mostrador.

import type { Destino } from './engine/extraer.ts'

export interface TurnoSala {
  numero: number
  nombre: string
  visual: boolean
  estado: 'esperando' | 'llamado' | 'confirmado'
  destino: Destino | null
  llamadoEn: number | null
  confirmadoEn: number | null
  veces: number
}

export interface EstadoSala {
  pausada: boolean
  siguiente: number
  celular: number
  llamados: number
  turnos: TurnoSala[]
}

export interface MetricasPilot {
  llamados: number
  confirmados: number
  latenciaMediaMs: number | null
  perdidasEvitadas: number
}

export function salaInicial(): EstadoSala {
  return {
    pausada: false,
    siguiente: 15,
    celular: 14,
    llamados: 0,
    turnos: [
      {
        numero: 14,
        nombre: 'Julieta González',
        visual: true,
        estado: 'esperando',
        destino: null,
        llamadoEn: null,
        confirmadoEn: null,
        veces: 0,
      },
    ],
  }
}

export function entregarTurno(s: EstadoSala, nombre: string, visual: boolean): EstadoSala {
  const numero = s.siguiente
  const limpio = nombre.trim().slice(0, 60)
  const turno: TurnoSala = {
    numero,
    nombre: limpio || `#${numero}`,
    visual,
    estado: 'esperando',
    destino: null,
    llamadoEn: null,
    confirmadoEn: null,
    veces: 0,
  }
  return { ...s, siguiente: numero + 1, celular: numero, turnos: [...s.turnos, turno] }
}

export function fijarPausa(s: EstadoSala, pausada: boolean): EstadoSala {
  return { ...s, pausada }
}

export function verCelular(s: EstadoSala, numero: number): EstadoSala {
  if (!s.turnos.some((t) => t.numero === numero)) return s
  return { ...s, celular: numero }
}

export function llamarTurno(s: EstadoSala, numero: number, destino: Destino, ahora: number): { estado: EstadoSala, ok: boolean } {
  if (s.pausada) return { estado: s, ok: false }
  const idx = s.turnos.findIndex((t) => t.numero === numero)
  if (idx < 0) return { estado: s, ok: false }
  const t = s.turnos[idx]!
  if (t.estado === 'confirmado') return { estado: s, ok: false }
  const nuevo: TurnoSala = {
    ...t,
    estado: 'llamado',
    destino,
    llamadoEn: ahora,
    confirmadoEn: null,
    veces: t.veces + 1,
  }
  const turnos = s.turnos.slice()
  turnos[idx] = nuevo
  return { estado: { ...s, turnos, celular: numero, llamados: s.llamados + 1 }, ok: true }
}

export function confirmarTurno(s: EstadoSala, numero: number, ahora: number): { estado: EstadoSala, latenciaMs: number | null } {
  const idx = s.turnos.findIndex((t) => t.numero === numero)
  if (idx < 0) return { estado: s, latenciaMs: null }
  const t = s.turnos[idx]!
  if (t.estado !== 'llamado' || t.llamadoEn === null) return { estado: s, latenciaMs: null }
  const latenciaMs = Math.max(0, ahora - t.llamadoEn)
  const turnos = s.turnos.slice()
  turnos[idx] = { ...t, estado: 'confirmado', confirmadoEn: ahora }
  return { estado: { ...s, turnos }, latenciaMs }
}

export function metricasSala(s: EstadoSala): MetricasPilot {
  const confirmados = s.turnos.filter((t): t is TurnoSala & { llamadoEn: number, confirmadoEn: number } =>
    t.estado === 'confirmado' && t.llamadoEn !== null && t.confirmadoEn !== null)
  const latencias = confirmados.map((t) => t.confirmadoEn - t.llamadoEn)
  return {
    llamados: s.llamados,
    confirmados: confirmados.length,
    latenciaMediaMs: latencias.length ? latencias.reduce((a, b) => a + b, 0) / latencias.length : null,
    perdidasEvitadas: confirmados.filter((t) => t.visual).length,
  }
}
