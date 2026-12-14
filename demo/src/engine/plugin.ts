// Contrato del motor opcional. No hay implementación en el bundle: Whisper
// u otro modelo ONNX se enchufa acá, con pesos servidos por el mismo origen.
// La CSP de la demo es connect-src 'none'. Habilitar WASM local pediría
// worker-src 'self' y 'wasm-unsafe-eval'. Nunca connect-src.

export interface EdgeAsrPlugin {
  readonly id: string
  /** Los pesos y la inferencia se quedan en el dispositivo. */
  readonly enDispositivo: true
  /** El plugin no puede subir audio. El valor true no pasa pluginEsLocal. */
  readonly subeAudio: false
  /**
   * Transcribe PCM que ya está en memoria. Hay que vaciar `muestras` al terminar
   * y no abrir conexiones, ni aunque el modelo se llame como uno de Hugging Face.
   */
  transcribir(muestras: Float32Array, hz: number): Promise<string>
}

export function pluginEsLocal(plugin: EdgeAsrPlugin): boolean {
  return plugin.enDispositivo === true && plugin.subeAudio === false && typeof plugin.transcribir === 'function'
}
