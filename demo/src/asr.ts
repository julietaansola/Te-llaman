// Web Speech API solo con processLocally. Si el navegador no puede prometer
// reconocimiento en el dispositivo, no se enciende: algunos motores suben el audio.

interface Reconocedor extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  processLocally: boolean
  onstart: (() => void) | null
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
  estado: (valor: 'active' | 'retry') => void,
): { detener: () => void } | null {
  const Ctor = ctor()
  if (!Ctor || !reconocimientoLocalDisponible()) return null
  let rec: Reconocedor
  try {
    rec = new Ctor()
    rec.processLocally = true
    if (!rec.processLocally) return null
  } catch {
    return null
  }
  rec.lang = lang
  rec.continuous = true
  rec.interimResults = false
  let cerrado = false
  let intentos = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  function detener() {
    if (cerrado) return
    cerrado = true
    clearTimeout(timer)
    rec.onstart = rec.onresult = rec.onerror = rec.onend = null
    try { rec.abort() } catch { /* ya detenido */ }
  }
  function fallo(codigo: string) {
    detener()
    onError(codigo)
  }
  function iniciar() {
    if (cerrado) return
    timer = setTimeout(() => fallo('timeout'), 10000)
    try { rec.start() } catch { fallo('start') }
  }
  rec.onstart = () => {
    clearTimeout(timer)
    estado('active')
  }
  rec.onresult = (ev) => {
    const e = ev as unknown as { resultIndex: number, results: ArrayLike<{ isFinal: boolean, 0: { transcript: string } }> }
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const fila = e.results[i]
      if (fila?.isFinal) {
        const texto = fila[0]?.transcript?.trim()
        if (texto) {
          intentos = 0
          onFinal(texto)
        }
      }
    }
  }
  rec.onerror = (ev) => {
    const codigo = (ev as unknown as { error?: string }).error ?? 'error'
    if (codigo !== 'no-speech') fallo(codigo)
  }
  rec.onend = () => {
    clearTimeout(timer)
    // Reiniciar solo tras un corte inesperado. Un resultado real renueva el presupuesto.
    if (intentos >= 3) return fallo('ended')
    estado('retry')
    timer = setTimeout(iniciar, 500 * 2 ** intentos++)
  }
  iniciar()
  return cerrado ? null : { detener }
}
