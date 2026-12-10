// Números hablados en español (y los equivalentes en inglés que usa la demo).
// "catorce" → 14, "veintiuno" → 21, "ciento cuatro" → 104, "a catorce" → "A-14".

import { quitarAcentos } from './fonetica.ts'

const UNIDADES: Record<string, number> = {
  cero: 0, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
}

const ESPECIALES: Record<string, number> = {
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
  dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23,
  veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27,
  veintiocho: 28, veintinueve: 29,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
}

const DECENAS: Record<string, number> = {
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
}

const DECENAS_INGLES = new Set(['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'])

const CENTENAS: Record<string, number> = {
  ciento: 100,
  doscientos: 200, doscientas: 200,
  trescientos: 300, trescientas: 300,
  cuatrocientos: 400, cuatrocientas: 400,
  quinientos: 500, quinientas: 500,
  seiscientos: 600, seiscientas: 600,
  setecientos: 700, setecientas: 700,
  ochocientos: 800, ochocientas: 800,
  novecientos: 900, novecientas: 900,
}

export interface TramoNumero {
  desde: number
  hasta: number
  valor: number
}

function unidadFlexible(t: string | undefined): number | null {
  if (!t) return null
  if (UNIDADES[t] !== undefined) return UNIDADES[t]
  if (t === 'un' || t === 'una') return 1
  return null
}

export function tokenizarNorm(frase: string): string[] {
  return quitarAcentos(frase).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
}

/** Lee un entero a partir del token i. `siguiente` es el primer token que no consumió. */
export function parsearDesde(tokens: string[], i: number): { valor: number, siguiente: number } | null {
  if (i >= tokens.length) return null
  const t = tokens[i]!

  if (/^\d{1,6}$/.test(t)) return { valor: Number(t), siguiente: i + 1 }

  if ((t === 'a' || t === 'an' || UNIDADES[t] !== undefined) && tokens[i + 1] === 'hundred') {
    const mult = t === 'a' || t === 'an' ? 1 : UNIDADES[t]!
    let idx = i + 2
    let valor = mult * 100
    if (tokens[idx] === 'and' || tokens[idx] === 'y') idx++
    const resto = parsearResto(tokens, idx)
    if (resto) return { valor: valor + resto.valor, siguiente: resto.siguiente }
    return { valor, siguiente: idx }
  }

  if (t === 'cien') return { valor: 100, siguiente: i + 1 }

  let idx = i
  let valor = 0
  let consumio = false

  if (CENTENAS[t] !== undefined) {
    valor += CENTENAS[t]
    idx++
    consumio = true
  } else if (t === 'hundred') {
    valor += 100
    idx++
    consumio = true
    if (tokens[idx] === 'and' || tokens[idx] === 'y') idx++
  }

  const resto = parsearResto(tokens, idx)
  if (resto) return { valor: valor + resto.valor, siguiente: resto.siguiente }
  if (consumio) return { valor, siguiente: idx }
  return null
}

function parsearResto(tokens: string[], idx: number): { valor: number, siguiente: number } | null {
  if (idx >= tokens.length) return null
  const t = tokens[idx]!
  if (ESPECIALES[t] !== undefined) return { valor: ESPECIALES[t], siguiente: idx + 1 }

  if (DECENAS[t] !== undefined) {
    let valor = DECENAS[t]
    let j = idx + 1
    if ((tokens[j] === 'y' || tokens[j] === 'and') && unidadFlexible(tokens[j + 1]) !== null) {
      valor += unidadFlexible(tokens[j + 1])!
      j += 2
    } else if (DECENAS_INGLES.has(t) && UNIDADES[tokens[j]!] !== undefined) {
      valor += UNIDADES[tokens[j]!]!
      j++
    }
    return { valor, siguiente: j }
  }

  if (UNIDADES[t] !== undefined) return { valor: UNIDADES[t], siguiente: idx + 1 }
  return null
}

export function tramosNumericos(tokens: string[]): TramoNumero[] {
  const out: TramoNumero[] = []
  let i = 0
  while (i < tokens.length) {
    const n = parsearDesde(tokens, i)
    if (n) {
      out.push({ desde: i, hasta: n.siguiente, valor: n.valor })
      i = n.siguiente
    } else {
      i++
    }
  }
  return out
}

/**
 * Parser estricto de una frase que es solo un número o un turno con letra.
 * "catorce" → 14. "a catorce" → "A-14". Si sobran palabras, null.
 */
export function parsearNumeroHablado(frase: string): number | string | null {
  const tokens = tokenizarNorm(frase)
  if (!tokens.length) return null
  let i = 0
  let letra: string | null = null
  const pareceLetra = tokens[0]!.length === 1 && /[a-z]/.test(tokens[0]!) && tokens.length > 1
    && !(tokens[0] === 'a' && tokens[1] === 'hundred')
  if (pareceLetra) {
    letra = tokens[0]!.toUpperCase()
    i = 1
  }
  const n = parsearDesde(tokens, i)
  if (!n || n.siguiente !== tokens.length) return null
  if (letra) return `${letra}-${n.valor}`
  return n.valor
}
