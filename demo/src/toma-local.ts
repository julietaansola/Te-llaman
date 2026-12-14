// Junta una frase del micrófono y se la pasa a un EdgeAsrPlugin que no sube audio.
// El PCM se copia y el buffer interno se suelta. Quien transcribe tiene que vaciar el copy.

import { pluginEsLocal, type EdgeAsrPlugin } from './engine/plugin.ts'

const SILENCIO_MS = 450
const TOPE_S = 15

let activo: EdgeAsrPlugin | null = null

export function fijarPluginLocal(plugin: EdgeAsrPlugin | null): boolean {
  if (plugin && !pluginEsLocal(plugin)) return false
  activo = plugin
  return true
}

export function pluginLocal(): EdgeAsrPlugin | null {
  return activo
}

export function vaciarPcm(pcm: Float32Array): void {
  pcm.fill(0)
}

export class TomaLocal {
  private muestras: number[] = []
  private silencioMs = 0
  private hablando = false
  private hz: number

  constructor(hz: number) {
    this.hz = hz
  }

  ajustar(hz: number): void {
    this.hz = hz
  }

  /** Copia el frame. Si la frase cerró, devuelve el PCM y olvida el buffer. */
  push(samples: ArrayLike<number>, speaking: boolean, dtMs: number): Float32Array | null {
    const tope = Math.floor(this.hz * TOPE_S)
    if (speaking || this.hablando) {
      for (let i = 0; i < samples.length; i++) this.muestras.push(samples[i] ?? 0)
      if (this.muestras.length > tope) this.muestras.splice(0, this.muestras.length - tope)
    }
    if (speaking) {
      this.hablando = true
      this.silencioMs = 0
      return null
    }
    if (!this.hablando) return null
    this.silencioMs += dtMs
    if (this.silencioMs < SILENCIO_MS) return null
    const pcm = Float32Array.from(this.muestras)
    this.muestras = []
    this.hablando = false
    this.silencioMs = 0
    return pcm
  }
}
