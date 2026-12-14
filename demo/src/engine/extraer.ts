// Extrae turno, nombre y destino de un llamado de sala y decide MATCH o IGNORED.
// El audio nunca entra acá: solo texto ya transcripto en el dispositivo.

import { normalizarFonetica, similitudNombre } from './fonetica.ts'
import { tokenizarNorm, tramosNumericos, type TramoNumero } from './numeros.ts'

export const UMBRAL_NOMBRE = 0.8

export const FRASES_DEMO = {
  exacta: 'Turno catorce, pasar al consultorio tres',
  ruidosa: 'Yulieta Gonsales, box dos por favor',
  ajena: 'María López, número ocho, ventanilla uno',
} as const

export const PERFIL_DEMO = { ticket: '14', nombre: 'Julieta González' }

export interface PerfilPaciente {
  ticket: string
  nombre: string
}

export type TipoDestino = 'consultorio' | 'box' | 'ventanilla' | 'piso' | 'guardia'

export interface Destino {
  tipo: TipoDestino
  numero: number | null
  crudo: string
}

export type Motivo = 'ticket' | 'nombre' | 'ticket-y-nombre' | 'otro-paciente' | 'sin-senal'

export interface ResultadoLlamado {
  transcript: string
  ticket: string | null
  nombre: string | null
  destino: Destino | null
  similitudNombre: number
  ticketCoincide: boolean
  claveFoneticaOida: string
  claveFoneticaPerfil: string
  decision: 'MATCH' | 'IGNORED'
  motivo: Motivo
}

interface Token {
  raw: string
  norm: string
}

const MARCADORES = new Set(['turno', 'turnos', 'numero', 'num', 'nro', 'ticket', 'number'])

const RELLENO = new Set([
  'turno', 'turnos', 'numero', 'num', 'nro', 'ticket', 'number', 'paciente', 'pasar', 'pase', 'pasa',
  'anda', 'vaya', 've', 'ir', 'al', 'a', 'el', 'la', 'los', 'las', 'por', 'favor', 'porfavor', 'porfa',
  'ahora', 'ya', 'del', 'de', 'que', 'hacia', 'sala', 'espera', 'sr', 'sra', 'senor', 'senora',
  'doctor', 'doctora', 'dra', 'dr', 'please', 'go', 'to', 'the', 'your', 'now', 'calling', 'te',
  'llaman', 'llamado', 'llamar', 'para', 'con', 'su', 'mi', 'es', 'en', 'se', 'le', 'lo', 'me',
  'you', 'they', 'are', 'patient', 'turn', 'miss', 'mr', 'mrs', 'and', 'y',
  'llamando', 'llaman', 'llama', 'llame',
])

const NO_SERIE = new Set(['y', 'e', 'o', 'u'])

const FORMAS: { tipo: TipoDestino, palabras: string[] }[] = [
  { tipo: 'consultorio', palabras: ['consultorio', 'consultorios', 'office', 'room', 'rooms'] },
  { tipo: 'box', palabras: ['box', 'bocs', 'boks', 'boxes'] },
  { tipo: 'ventanilla', palabras: ['ventanilla', 'ventanillas', 'mostrador', 'window', 'counter'] },
  { tipo: 'piso', palabras: ['piso', 'pisos', 'planta', 'floor'] },
  { tipo: 'guardia', palabras: ['guardia', 'emergencia', 'urgencia', 'emergency'] },
]

const PUENTE = new Set(['por', 'favor', 'the', 'numero', 'number', 'nro'])

function tokenizar(frase: string): Token[] {
  const crudos = frase.match(/[0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g) ?? []
  const norms = tokenizarNorm(frase)
  return crudos.map((raw, i) => ({ raw, norm: norms[i] ?? raw.toLowerCase() }))
}

function tipoDe(norm: string): TipoDestino | null {
  const fon = normalizarFonetica(norm)
  for (const f of FORMAS) {
    for (const p of f.palabras) {
      if (p === norm || normalizarFonetica(p) === fon) return f.tipo
    }
  }
  return null
}

function formatearTicket(letra: string | null, numero: number): string {
  return letra ? `${letra}-${numero}` : String(numero)
}

export function parsearTicketEscrito(texto: string): { letra: string | null, numero: number | null } {
  const compacto = tokenizarNorm(texto).join('')
  const m = compacto.match(/^([a-z])?(\d{1,6})$/)
  if (!m) return { letra: null, numero: null }
  return { letra: m[1] ? m[1].toUpperCase() : null, numero: Number(m[2]) }
}

function buscarDestino(tokens: Token[], tramos: TramoNumero[]): { destino: Destino, consumidos: Set<number> } | null {
  for (let i = 0; i < tokens.length; i++) {
    const tipo = tipoDe(tokens[i]!.norm)
    if (!tipo) continue
    let j = i + 1
    while (j < tokens.length && PUENTE.has(tokens[j]!.norm)) j++
    const tramo = tramos.find((t) => t.desde === j)
    const consumidos = new Set<number>([i])
    if (tramo) {
      for (let k = tramo.desde; k < tramo.hasta; k++) consumidos.add(k)
      for (let k = i + 1; k < tramo.desde; k++) consumidos.add(k)
    }
    const hasta = tramo ? tramo.hasta : i + 1
    return {
      destino: { tipo, numero: tramo ? tramo.valor : null, crudo: tokens.slice(i, hasta).map((t) => t.raw).join(' ') },
      consumidos,
    }
  }
  return null
}

function esLetraSerie(norm: string | undefined): norm is string {
  return !!norm && norm.length === 1 && /[a-z]/.test(norm) && !NO_SERIE.has(norm)
}

/**
 * "a catorce" es el turno A-14 solo si el perfil es la serie A o la letra viene en mayúscula.
 * Si no, la "a" es la preposición de "pasar a catorce" / "llamando a catorce".
 */
function esLetraDeSerie(token: Token | undefined, perfil: PerfilPaciente): token is Token {
  if (!token || !esLetraSerie(token.norm)) return false
  if (token.norm !== 'a') return true
  if (token.raw === 'A') return true
  return parsearTicketEscrito(perfil.ticket).letra === 'A'
}

function buscarTicket(tokens: Token[], tramos: TramoNumero[], ocupados: Set<number>, perfil: PerfilPaciente): { texto: string, indices: number[] } | null {
  const libres = tramos.filter((t) => {
    for (let k = t.desde; k < t.hasta; k++) if (ocupados.has(k)) return false
    return true
  })
  if (!libres.length) return null

  const puntaje = (t: TramoNumero): number => {
    const prev = tokens[t.desde - 1]
    const antes = tokens[t.desde - 2]
    if (prev && MARCADORES.has(prev.norm)) return 3
    if (esLetraDeSerie(prev, perfil) && antes && MARCADORES.has(antes.norm)) return 3
    if (esLetraDeSerie(prev, perfil)) return 2
    return 1
  }

  const elegido = [...libres].sort((a, b) => puntaje(b) - puntaje(a) || a.desde - b.desde)[0]!
  // Sin marcador ni letra, un número suelto igual puede ser el turno (el otro número ya lo consumió el destino).
  const prev = tokens[elegido.desde - 1]
  const letra = esLetraDeSerie(prev, perfil) ? prev.norm.toUpperCase() : null
  const indices: number[] = []
  for (let k = elegido.desde; k < elegido.hasta; k++) indices.push(k)
  if (letra) indices.push(elegido.desde - 1)
  return { texto: formatearTicket(letra, elegido.valor), indices }
}

export function extraerLlamado(frase: string, perfil: PerfilPaciente): ResultadoLlamado {
  const tokens = tokenizar(frase)
  const norms = tokens.map((t) => t.norm)
  const tramos = tramosNumericos(norms)
  const dest = buscarDestino(tokens, tramos)
  const ocupados = new Set<number>(dest?.consumidos ?? [])
  const ticketInfo = buscarTicket(tokens, tramos, ocupados, perfil)
  if (ticketInfo) for (const i of ticketInfo.indices) ocupados.add(i)
  for (const tr of tramos) {
    for (let k = tr.desde; k < tr.hasta; k++) ocupados.add(k)
  }

  const nombreTokens = tokens.filter((t, i) => !ocupados.has(i) && !RELLENO.has(t.norm) && !tipoDe(t.norm) && !MARCADORES.has(t.norm))
  const nombre = nombreTokens.length ? nombreTokens.map((t) => t.raw).join(' ') : null
  const similitud = nombre ? similitudNombre(perfil.nombre, nombre) : 0
  const oido = ticketInfo ? parsearTicketEscrito(ticketInfo.texto) : { letra: null, numero: null }
  const esperado = parsearTicketEscrito(perfil.ticket)
  const ticketCoincide = oido.numero !== null && esperado.numero !== null && oido.numero === esperado.numero
    && !(esperado.letra && oido.letra && esperado.letra !== oido.letra)
  const nombreOk = similitud >= UMBRAL_NOMBRE
  const ticketPresente = !!ticketInfo

  let decision: 'MATCH' | 'IGNORED' = 'IGNORED'
  let motivo: Motivo = 'sin-senal'
  if (ticketCoincide && nombreOk) {
    decision = 'MATCH'
    motivo = 'ticket-y-nombre'
  } else if (ticketCoincide) {
    decision = 'MATCH'
    motivo = 'ticket'
  } else if (nombreOk && (!ticketPresente || similitud >= 0.92)) {
    decision = 'MATCH'
    motivo = 'nombre'
  } else if (ticketPresente || (nombre && similitud > 0)) {
    decision = 'IGNORED'
    motivo = 'otro-paciente'
  }

  return {
    transcript: frase.trim(),
    ticket: ticketInfo?.texto ?? null,
    nombre,
    destino: dest?.destino ?? null,
    similitudNombre: similitud,
    ticketCoincide,
    claveFoneticaOida: normalizarFonetica(nombre ?? ''),
    claveFoneticaPerfil: normalizarFonetica(perfil.nombre),
    decision,
    motivo,
  }
}
