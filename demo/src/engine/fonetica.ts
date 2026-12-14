// Normalización fonética rioplatense y similitud. Pura: sin red ni audio.
// Cubre seseo (z/c → s), yeísmo (ll → y), betacismo (v → b), h muda,
// x/cs → ks ("box" ≈ "bocs") y la confusión j/y de los reconocedores ("Julieta" ≈ "Yulieta").

export function quitarAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '')
}

function normalizarPalabra(p: string): string {
  if (/^\d+$/.test(p)) return p
  let s = p
  s = s.replace(/ch/g, 'ç')
  s = s.replace(/ll/g, 'y')
  s = s.replace(/z/g, 's')
  s = s.replace(/c(?=[ei])/g, 's')
  s = s.replace(/qu/g, 'k')
  s = s.replace(/c/g, 'k')
  s = s.replace(/v/g, 'b')
  s = s.replace(/h/g, '')
  s = s.replace(/x/g, 'ks')
  s = s.replace(/gue/g, 'ge').replace(/gui/g, 'gi')
  s = s.replace(/g(?=[ei])/g, 'j')
  s = s.replace(/y/g, 'j')
  s = s.replace(/ç/g, 'ch')
  s = s.replace(/([a-z])\1+/g, '$1')
  return s
}

/** Clave fonética estable. Aplicarla dos veces no cambia el resultado. */
export function normalizarFonetica(texto: string): string {
  const limpio = quitarAcentos(texto).toLowerCase()
  return limpio.split(/[^a-z0-9]+/).filter(Boolean).map(normalizarPalabra).filter(Boolean).join(' ')
}

export function distanciaLevenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  const fila: number[] = new Array(b.length + 1)
  for (let j = 0; j <= b.length; j++) fila[j] = j
  for (let i = 1; i <= a.length; i++) {
    let prev = fila[0]!
    fila[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = fila[j]!
      const costo = a[i - 1] === b[j - 1] ? 0 : 1
      fila[j] = Math.min(tmp + 1, fila[j - 1]! + 1, prev + costo)
      prev = tmp
    }
  }
  return fila[b.length]!
}

export function similitudCadenas(a: string, b: string): number {
  if (a === b) return 1
  const m = Math.max(a.length, b.length)
  if (!m) return 1
  return 1 - distanciaLevenshtein(a, b) / m
}

/**
 * Juan/Juana, Martín/Martina, María/Mario, Paula/Paulo, Andrés/Andrea.
 * No es un error de ASR: son otras personas. El resto de la similitud se capa.
 */
function colisionDeGenero(a: string, b: string): boolean {
  if (a === b || !a || !b) return false
  const [corto, largo] = a.length <= b.length ? [a, b] : [b, a]
  if (largo.startsWith(corto)) {
    const extra = largo.slice(corto.length)
    if (extra === 'a' || extra === 'o' || extra === 's') return true
  }
  if (a.length === b.length && a.slice(0, -1) === b.slice(0, -1)) {
    const ua = a.at(-1)!
    const ub = b.at(-1)!
    const clase = (c: string) => ('ao'.includes(c) ? 'vocal' : c === 's' ? 's' : '')
    if (clase(ua) && clase(ub) && ua !== ub) return true
  }
  if (a.length === b.length && a.length > 3 && a.slice(0, -2) === b.slice(0, -2)) {
    const sa = a.slice(-2)
    const sb = b.slice(-2)
    if ((sa === 'ea' && sb === 'es') || (sa === 'es' && sb === 'ea')) return true
  }
  return false
}

function puntajeAlineado(pares: [string, string][], divisor: number): number {
  let s = 0
  let genero = false
  for (const [a, b] of pares) {
    if (colisionDeGenero(a, b)) genero = true
    s += similitudCadenas(a, b)
  }
  const score = s / divisor
  return genero ? Math.min(score, 0.74) : score
}

function similitudTokens(perfil: string[], oido: string[]): number {
  if (!perfil.length || !oido.length) return 0
  const n = perfil.length
  const m = oido.length
  // "Ana" no es "Ana María": un perfil de una sola palabra no absorbe un nombre más largo.
  if (n === 1 && m > 1) return similitudCadenas(perfil[0]!, oido[0]!) / m
  if (m >= n) {
    let best = 0
    for (let i = 0; i <= m - n; i++) {
      const pares: [string, string][] = []
      for (let k = 0; k < n; k++) pares.push([perfil[k]!, oido[i + k]!])
      best = Math.max(best, puntajeAlineado(pares, n))
    }
    return best
  }
  const pares: [string, string][] = []
  for (let k = 0; k < m; k++) pares.push([perfil[k]!, oido[k]!])
  return puntajeAlineado(pares, n)
}

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los'])

/** Saca "de/del/la" y la "y" fonética del medio. Conserva "De León" y la inicial "J Pérez". */
function sinParticulas(tokens: string[]): string[] {
  if (tokens.length < 2) return tokens
  const filtrados = tokens.filter((t, i) => {
    if (PARTICULAS.has(t)) return i === 0 && tokens.length === 2
    if (t === 'j' && i > 0 && i < tokens.length - 1) return false
    return true
  })
  return filtrados.length ? filtrados : tokens
}

/** Similitud 0..1 entre dos nombres, ya con yeísmo, seseo y j/y unificados. */
export function similitudNombre(perfil: string, oido: string): number {
  const a = sinParticulas(normalizarFonetica(perfil).split(' ').filter(Boolean))
  const b = sinParticulas(normalizarFonetica(oido).split(' ').filter(Boolean))
  return similitudTokens(a, b)
}
