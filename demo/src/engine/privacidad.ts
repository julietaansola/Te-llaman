// Invariante de la demo: el motor no recibe muestras de audio y no tiene un canal de red.
// La página, además, fija Content-Security-Policy connect-src 'none'.

export interface GarantiaPrivacidad {
  audioAlmacenadoMs: 0
  bytesNube: 0
  enDispositivo: 1
}

export function garantiaPrivacidad(): GarantiaPrivacidad {
  return { audioAlmacenadoMs: 0, bytesNube: 0, enDispositivo: 1 }
}

/** Motores de transcripción previstos. Whisper no viaja en el bundle. */
export const MOTORES_ASR = [
  {
    id: 'simulado',
    enDispositivo: true,
    incluido: true,
    subeAudio: false,
    notas: 'Frases de la sala, inyectadas en el dispositivo. No abre el micrófono.',
  },
  {
    id: 'web-speech',
    enDispositivo: true,
    incluido: true,
    subeAudio: false,
    notas: 'Web Speech API solo si el navegador expone processLocally. Si no, no se enciende.',
  },
  {
    id: 'whisper-wasm',
    enDispositivo: true,
    incluido: false,
    subeAudio: false,
    paquete: '@huggingface/transformers',
    modelo: 'Xenova/whisper-tiny',
    runtime: 'WASM/WebGPU',
    notas: 'Plugin opcional. Los pesos ONNX se sirven en local y el audio se copia a la memoria WASM y se borra. No está empaquetado: la demo abre al instante.',
  },
] as const

export type IdMotorAsr = (typeof MOTORES_ASR)[number]['id']
