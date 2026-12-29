import { execFileSync } from 'node:child_process'
import { HZ, mezclar, VOZ_DBFS } from '../sintesis.ts'

export const CONDICIONES = ['limpio', '10 dB', '0 dB'] as const
export type Condicion = typeof CONDICIONES[number]

export function sintetizar(texto: string): Float32Array {
  const wav = execFileSync('espeak-ng', ['-v', 'es-419', '-s', '155', '--stdout', texto])
  const raw = execFileSync('sox', ['-D', '-v', '0.5', '-t', 'wav', '-', '-r', String(HZ), '-c', '1',
    '-b', '16', '-e', 'signed-integer', '-L', '-t', 'raw', '-'], { input: wav })
  const muestras = Float32Array.from({ length: raw.length / 2 }, (_, i) => raw.readInt16LE(i * 2) / 32768)
  // Anclar el reloj a la primera muestra audible y normalizar antes de añadir ruido.
  let a = 0, b = muestras.length
  while (a < b && Math.abs(muestras[a]) < 0.001) a++
  while (b > a && Math.abs(muestras[b - 1]) < 0.001) b--
  if (b === a) throw new Error('Voz vacía')
  const voz = muestras.subarray(a, b)
  const rms = Math.sqrt(voz.reduce((s, x) => s + x * x, 0) / voz.length)
  const ganancia = 10 ** (VOZ_DBFS / 20) / rms
  return voz.map(x => x * ganancia)
}

export function audio(voz: Float32Array, condicion: Condicion) {
  if (!voz.length) throw new Error('Voz vacía')
  // Conservar la misma realización de ruido para las dos relaciones señal/ruido.
  const base = mezclar(voz, 0)
  const inicio = base.inicioHabla
  const factor = condicion === 'limpio' ? 0 : condicion === '10 dB' ? 10 ** (-10 / 20) : 1
  const pcm = Buffer.alloc(base.pcm.length * 2)
  for (let i = 0; i < base.pcm.length; i++) {
    const v = voz[i - inicio] ?? 0
    const muestra = Math.round((v + (base.pcm[i] - v) * factor) * 32767)
    if (!Number.isFinite(muestra) || Math.abs(muestra) > 32767) throw new Error('PCM fuera de rango')
    pcm.writeInt16LE(muestra, i * 2)
  }
  return { pcm, prefijoMs: inicio * 1000 / HZ }
}
