// Lectura fácil determinista. Misma entrada, mismas oraciones, en cuatro registros.

import type { Destino, TipoDestino } from './extraer.ts'

export interface AlertaFacil {
  claro: string[]
  es: string[]
  en: string[]
  pt: string[]
}

const NOMBRE: Record<TipoDestino, { claro: string, es: string, en: string, pt: string, art: string }> = {
  consultorio: { claro: 'consultorio', es: 'consultorio', en: 'office', pt: 'consultório', art: 'al' },
  box: { claro: 'box', es: 'box', en: 'box', pt: 'box', art: 'al' },
  ventanilla: { claro: 'ventanilla', es: 'ventanilla', en: 'window', pt: 'guichê', art: 'a la' },
  piso: { claro: 'piso', es: 'piso', en: 'floor', pt: 'andar', art: 'al' },
  guardia: { claro: 'guardia', es: 'guardia', en: 'emergency room', pt: 'emergência', art: 'a la' },
}

function lugar(tipo: TipoDestino, numero: number | null, idioma: 'es' | 'en' | 'pt'): string {
  const n = NOMBRE[tipo]
  const base = n[idioma]
  return numero === null ? base : `${base} ${numero}`
}

export function destinoGrande(destino: Destino | null, idioma: 'es' | 'en'): string {
  if (!destino) return idioma === 'es' ? 'Mostrador' : 'Front desk'
  const texto = lugar(destino.tipo, destino.numero, idioma)
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export function generarAlerta(opts: { nombre: string, ticket: string, destino: Destino | null }): AlertaFacil {
  const nombre = opts.nombre.trim()
  const ticket = opts.ticket.trim() || '—'
  const d = opts.destino
  const n = d ? NOMBRE[d.tipo] : null
  const num = d?.numero

  const anda = !n
    ? 'Andá al mostrador.'
    : num === null || num === undefined
      ? `Andá ${n.art} ${n.claro}.`
      : `Andá ${n.art} ${n.claro} ${num}.`
  const pasa = !n
    ? 'Acercate al mostrador.'
    : num === null || num === undefined
      ? `Pasá ${n.art} ${n.es}.`
      : `Pasá ${n.art} ${n.es} ${num}.`
  const go = !d
    ? 'Come to the desk.'
    : `Go to ${lugar(d.tipo, d.numero, 'en')}.`
  const va = !d
    ? 'Chegue ao balcão.'
    : d.tipo === 'guardia' && d.numero === null
      ? 'Vá à emergência.'
      : `Vá ao ${lugar(d.tipo, d.numero, 'pt')}.`

  const claro = ['Te llaman.']
  const es = [nombre ? `Te llaman, ${nombre}.` : 'Te llaman.']
  const en = [nombre ? `They're calling you, ${nombre}.` : "They're calling you."]
  const pt = [nombre ? `Estão chamando você, ${nombre}.` : 'Estão chamando você.']

  if (nombre) claro.push(`Sos ${nombre}.`)
  claro.push(`Tu turno es el ${ticket}.`, anda)
  es.push(`Turno ${ticket}.`, pasa)
  en.push(`Ticket ${ticket}.`, go)
  pt.push(`Senha ${ticket}.`, va)

  return { claro, es, en, pt }
}
