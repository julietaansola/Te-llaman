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

function similitudTokens(perfil: string[], oido: string[]): number {
  if (!perfil.length || !oido.length) return 0
  const n = perfil.length
  const m = oido.length
  if (m >= n) {
    let best = 0
    for (let i = 0; i <= m - n; i++) {
      let s = 0
      for (let k = 0; k < n; k++) s += similitudCadenas(perfil[k]!, oido[i + k]!)
      best = Math.max(best, s / n)
    }
    return best
  }
  let s = 0
  for (let k = 0; k < n; k++) s += k < m ? similitudCadenas(perfil[k]!, oido[k]!) : 0
  return s / n
}

/** Similitud 0..1 entre dos nombres, ya con yeísmo, seseo y j/y unificados. */
export function similitudNombre(perfil: string, oido: string): number {
  const a = normalizarFonetica(perfil).split(' ').filter(Boolean)
  const b = normalizarFonetica(oido).split(' ').filter(Boolean)
  return similitudTokens(a, b)
}
