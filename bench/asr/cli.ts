import { spawn, execFileSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs'
import { setTimeout as esperar } from 'node:timers/promises'
import { cpus } from 'node:os'
import { LLAMADOS } from '../corpus.ts'
import { HZ } from '../sintesis.ts'
import { audio, CONDICIONES, sintetizar } from './audio.ts'
import { evaluar, procesarFinal, resumir, tabla, type Evento, type Lectura } from './evaluar.ts'

const modelo = process.env.VOSK_MODEL
if (!modelo) throw new Error('Indicá VOSK_MODEL. Ver docs/benchmark-asr.md')
const dispositivo = process.env.ASR_DEVICE || `${process.platform}-${process.arch}`
if (!/^[a-zA-Z0-9_.-]{1,60}$/.test(dispositivo)) throw new Error('Usá una etiqueta de equipo sin espacios ni datos personales.')
const carpeta = 'bench/asr/salida'
const version = (cmd: string) => execFileSync(cmd, ['--version'], { encoding: 'utf8' }).split('\n')[0]
const versiones = { dispositivo, cpu: cpus()[0]?.model, arquitectura: process.arch, sistema: process.platform,
  node: process.version, voz: version('espeak-ng'), sox: version('sox') }
const voces = LLAMADOS.map(c => sintetizar(c.texto))
const worker = spawn('python3', ['-u', 'bench/asr/vosk_local.py', modelo], { stdio: ['pipe', 'pipe', 'inherit'] })
const lineas = createInterface({ input: worker.stdout })[Symbol.asyncIterator]()
async function respuesta() {
  const limite = setTimeout(() => worker.kill(), 30000)
  try {
    const linea = await lineas.next()
    if (linea.done) throw new Error('El reconocedor se detuvo o agotó su plazo')
    return JSON.parse(linea.value)
  } finally { clearTimeout(limite) }
}

async function enviar(dato: string) {
  worker.stdin.write(dato + '\n')
  const final: unknown = await respuesta()
  if (final !== null && typeof final !== 'string') throw new Error('Respuesta de ASR inválida')
  return final
}

async function reconocer(clip: ReturnType<typeof audio>, perfil: typeof LLAMADOS[number]['perfil']) {
  await enviar('inicio')
  const lectura: Lectura = { finales: [], alerta: null }
  const inicio = performance.now()
  const inicioVoz = inicio + clip.prefijoMs
  const bloque = HZ * 2 / 10 // 100 ms, mono, PCM16
  for (let i = 0; i < clip.pcm.length; i += bloque) {
    const fin = Math.min(i + bloque, clip.pcm.length)
    // Ningún bloque está disponible antes del instante de captura que le corresponde.
    const falta = inicio + fin * 1000 / (HZ * 2) - performance.now()
    if (falta > 0) await esperar(Math.ceil(falta))
    const texto = await enviar(clip.pcm.subarray(i, fin).toString('base64'))
    if (texto !== null) procesarFinal(lectura, texto, perfil, inicioVoz)
  }
  const final = await enviar('fin')
  if (final === null) throw new Error('No se recibió el resultado final')
  procesarFinal(lectura, final, perfil, inicioVoz)
  return lectura
}

try {
  const motor = await respuesta()
  console.log({ ...versiones, ...motor })
  const eventos: Evento[] = []
  mkdirSync(carpeta, { recursive: true })
  let fallo = false
  for (const [i, caso] of LLAMADOS.entries()) {
    for (const condicion of CONDICIONES) {
      let lectura: Lectura | null = null
      if (!fallo) {
        try { lectura = await reconocer(audio(voces[i], condicion), caso.perfil) }
        catch (err) { fallo = true; console.error(err) }
      }
      const evento = evaluar({ dispositivo, condicion }, caso, lectura)
      eventos.push(evento)
      console.log(JSON.stringify(evento))
    }
  }
  const resumen = resumir(eventos)
  const informe = tabla(resumen)
  console.log(informe)
  writeFileSync(`${carpeta}/informe.json`, JSON.stringify({ ...versiones, ...motor, resumen, eventos }, null, 2) + '\n')
  writeFileSync(`${carpeta}/resumen.md`, informe + '\n')
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, informe + '\n')
  if (fallo || !eventos.some(e => e.finales?.length)) process.exitCode = 1
} finally {
  worker.stdin.end()
  worker.kill()
}
