import { dbDesdeRms, duracionSimulada, esHabla, medirOndaSintetica, sintetico, UMBRAL_DB, type MedicionVad } from './engine/vad.ts'

export type { MedicionVad }

export function dibujar(canvas: HTMLCanvasElement, samples: ArrayLike<number>): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = canvas.clientWidth || 640
  const h = canvas.clientHeight || 128
  const bw = Math.floor(w * dpr)
  const bh = Math.floor(h * dpr)
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw
    canvas.height = bh
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#14202b'
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#ffd400'
  ctx.lineWidth = 2
  ctx.beginPath()
  const n = samples.length
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? w / 2 : (i / (n - 1)) * w
    const y = h / 2 - (samples[i] ?? 0) * (h * 0.42)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
}

export function animarSintetica(
  canvas: HTMLCanvasElement,
  frase: string,
  reducido: boolean,
  onDb: (db: number) => void,
): { cancelar: () => void, terminado: Promise<MedicionVad> } {
  const medicion = medirOndaSintetica(frase)
  const durMs = duracionSimulada(frase)
  const dur = durMs / 1000
  let cancelado = false
  let raf = 0
  let timer = 0
  const terminado = new Promise<MedicionVad>((resolve) => {
    const fin = () => {
      if (cancelado) return
      cancelado = true
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      resolve(medicion)
    }
    timer = window.setTimeout(fin, durMs + 800)
    if (reducido) {
      const muestras = new Float32Array(64)
      for (let i = 0; i < muestras.length; i++) muestras[i] = sintetico(dur * (0.2 + 0.6 * (i / muestras.length)), dur)
      dibujar(canvas, muestras)
      onDb(medicion.peakDb)
      fin()
      return
    }
    const t0 = performance.now()
    const frame = () => {
      if (cancelado) return
      const t = (performance.now() - t0) / 1000
      const muestras = new Float32Array(96)
      for (let i = 0; i < muestras.length; i++) {
        const momento = Math.max(0, t - (muestras.length - 1 - i) * 0.012)
        muestras[i] = sintetico(momento, dur)
      }
      dibujar(canvas, muestras)
      onDb(dbDesdeRms(Math.abs(sintetico(Math.min(t, dur), dur)) / Math.SQRT2))
      if (t >= dur) {
        fin()
        return
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
  })
  return {
    cancelar() {
      cancelado = true
      clearTimeout(timer)
      cancelAnimationFrame(raf)
    },
    terminado,
  }
}

export interface MarcoMic {
  db: number
  speaking: boolean
  speechMs: number
  peakDb: number
  samples: Float32Array
}

export async function abrirMic(onFrame: (marco: MarcoMic) => void, alCortar: () => void): Promise<{ hz: number, detener: () => void }> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('no-mic')
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    video: false,
  })
  let contexto: AudioContext | undefined
  try {
    const ctx = new AudioContext()
    contexto = ctx
    for (const pista of stream.getTracks()) {
      pista.addEventListener('ended', alCortar, { once: true })
    }
    const source = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    source.connect(analyser)
    const buf = new Float32Array(analyser.fftSize)
    let speechMs = 0
    let peakDb = -90
    let ultimo = performance.now()
    let vivo = true
    if (ctx.state === 'suspended') await ctx.resume()
    if (!stream.active) throw new Error('inactive')
    const loop = () => {
      if (!vivo) return
      analyser.getFloatTimeDomainData(buf)
      let sum = 0
      for (let i = 0; i < buf.length; i++) sum += (buf[i] ?? 0) ** 2
      const db = dbDesdeRms(Math.sqrt(sum / buf.length))
      const ahora = performance.now()
      if (esHabla(db)) speechMs += ahora - ultimo
      ultimo = ahora
      if (db > peakDb) peakDb = db
      onFrame({ db, speaking: esHabla(db), speechMs, peakDb, samples: buf })
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
    return {
      hz: ctx.sampleRate,
      detener() {
        vivo = false
        for (const pista of stream.getTracks()) pista.stop()
        void ctx.close()
      },
    }
  } catch (error) {
    for (const pista of stream.getTracks()) pista.stop()
    void contexto?.close()
    throw error
  }
}

export { UMBRAL_DB }
