import test from 'node:test'
import assert from 'node:assert/strict'
import { LLAMADOS } from '../bench/corpus.ts'
import { HZ } from '../bench/sintesis.ts'
import { audio, CONDICIONES } from '../bench/asr/audio.ts'
import { evaluar, procesarFinal, resumir, tabla, type Lectura, type Grupo } from '../bench/asr/evaluar.ts'

const grupo: Grupo = { dispositivo: 'cpu', condicion: 'limpio' }
const objetivo = LLAMADOS.find(c => c.id === 'j-turno')!
const ajeno = LLAMADOS.find(c => c.id === 'j-ajena')!
const vacia = (): Lectura => ({ finales: [], alerta: null })
const acierto = (ms: number): Lectura => ({ finales: ['turno catorce'], alerta: { ms, destino: null } })

test('17 anuncios distintos en cada una de las tres condiciones, sin perder etiquetas', () => {
  const eventos = CONDICIONES.flatMap(condicion =>
    LLAMADOS.map(caso => evaluar({ ...grupo, condicion }, caso, vacia())))
  assert.equal(eventos.length, 51)
  const filas = resumir(eventos)
  assert.equal(filas.length, 3)
  for (const f of filas) {
    assert.equal(f.positivos, 10)
    assert.equal(f.distractores, 7)
    assert.equal(f.omisiones, 10)
    assert.equal(f.noEvaluables, 0)
  }
})

test('solo cuenta la transcripción del ASR, no la frase original', () => {
  const l = vacia()
  procesarFinal(l, 'turno veinte consultorio dos', objetivo.perfil, 0)
  assert.equal(evaluar(grupo, objetivo, l).resultado, 'omisión')
  procesarFinal(l, 'turno catorce consultorio cinco', objetivo.perfil, 0)
  const primero = evaluar(grupo, objetivo, l)
  assert.equal(primero.resultado, 'acierto')
  assert.equal(primero.destino, 'consultorio 5')
  assert.equal(primero.esperado, 'consultorio 3')
  assert.equal(resumir([primero])[0].destinosExactos, 0)
  procesarFinal(l, 'turno catorce consultorio tres', objetivo.perfil, 0)
  assert.equal(l.alerta?.ms, primero.latenciaMs)
  assert.equal(l.alerta?.destino, primero.destino)
  assert.equal(evaluar(grupo, ajeno, l).resultado, 'falsa alarma')
})

test('un fallo de infraestructura se informa aparte, el silencio es evaluable', () => {
  const f = resumir([evaluar(grupo, objetivo, null), evaluar(grupo, ajeno, vacia())])[0]
  assert.equal(f.positivos, 0)
  assert.equal(f.distractores, 1)
  assert.equal(f.rechazos, 1)
  assert.equal(f.noEvaluables, 1)
  assert.equal(f.medianaMs, null)
  assert.equal(f.p95Ms, null)
  assert.doesNotMatch(tabla([f]), /NaN|0\/0/)
})

test('la latencia excluye omisiones y falsas alarmas y separa equipos', () => {
  const otro = { ...grupo, dispositivo: 'otro' }
  const eventos = [evaluar(grupo, objetivo, acierto(100)), evaluar(grupo, LLAMADOS[1], acierto(301)),
    evaluar(grupo, LLAMADOS[2], vacia()), evaluar(grupo, ajeno, acierto(900)),
    evaluar(otro, objetivo, acierto(700))]
  const [a, b] = resumir(eventos)
  assert.equal(a.medianaMs, 200.5)
  assert.equal(a.p95Ms, 301)
  assert.equal(a.falsas, 1)
  assert.equal(b.medianaMs, 700)
  assert.throws(() => resumir([...eventos, eventos[0]]), /duplicado/)
})

test('mezcla reproducible, con el mismo recorte de voz y SNR calibrada', () => {
  const voz = Float32Array.from({ length: HZ }, (_, i) => 0.05 * Math.sin(2 * Math.PI * i * 230 / HZ))
  const limpia = audio(voz, 'limpio')
  const inicio = limpia.prefijoMs * HZ / 1000
  assert.equal(limpia.pcm.length, 2 * (voz.length + 2 * inicio))
  for (const condicion of ['10 dB', '0 dB'] as const) {
    const { pcm } = audio(voz, condicion)
    assert.deepEqual(pcm, audio(voz, condicion).pcm)
    let v = 0, r = 0
    for (let i = inicio; i < inicio + voz.length; i++) {
      const muestra = limpia.pcm.readInt16LE(i * 2)
      v += muestra ** 2
      r += (pcm.readInt16LE(i * 2) - muestra) ** 2
    }
    assert.ok(Math.abs(10 * Math.log10(v / r) - parseFloat(condicion)) < 0.02)
  }
  assert.throws(() => audio(new Float32Array(), 'limpio'), /vacía/)
})
