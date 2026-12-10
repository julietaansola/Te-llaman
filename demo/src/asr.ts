// Web Speech API solo con processLocally. Si el navegador no puede prometer
// reconocimiento en el dispositivo, no se enciende: algunos motores suben el audio.

interface Reconocedor extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  processLocally: boolean
  onresult: ((ev: Event) => void) | null
  onerror: ((ev: Event) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

function ctor(): (new () => Reconocedor) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => Reconocedor
    webkitSpeechRecognition?: new () => Reconocedor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function reconocimientoLocalDisponible(): boolean {
  const Ctor = ctor()
  if (!Ctor) return false
  return 'processLocally' in Ctor.prototype
}

export function iniciarReconocimiento(
  lang: string,
  onFinal: (texto: string) => void,
  onError: (codigo: string) => void,
): { detener: () => void } | null {
  const Ctor = ctor()
  if (!Ctor || !reconocimientoLocalDisponible()) return null
  const rec = new Ctor()
  rec.lang = lang
  rec.continuous = true
  rec.interimResults = false
  rec.processLocally = true
  rec.onresult = (ev) => {
    const e = ev as unknown as { resultIndex: number, results: ArrayLike<{ isFinal: boolean, 0: { transcript: string } }> }
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const fila = e.results[i]
      if (fila?.isFinal) {
        const texto = fila[0]?.transcript?.trim()
        if (texto) onFinal(texto)
      }
    }
  }
  rec.onerror = (ev) => {
    const codigo = (ev as unknown as { error?: string }).error ?? 'error'
    if (codigo === 'aborted' || codigo === 'no-speech') return
    onError(codigo)
  }
  rec.onend = () => {
    // continuous a veces corta solo; si sigue vivo, el llamador decide.
  }
  try {
    rec.start()
  } catch {
    onError('start')
    return null
  }
  return {
    detener() {
      rec.onend = null
      rec.onresult = null
      rec.onerror = null
      try { rec.abort() } catch { /* ya detenido */ }
    },
  }
}
