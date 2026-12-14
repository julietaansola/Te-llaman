import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  agregarSub, conEscala, conPausa, escalaDe, estadoSubInicial, ESCALAS, sinLineas,
} from '../demo/src/subtitulos.ts'
import { fijarPluginLocal, TomaLocal, vaciarPcm } from '../demo/src/toma-local.ts'
import type { EdgeAsrPlugin } from '../demo/src/engine/plugin.ts'

const local: EdgeAsrPlugin = {
  id: 'prueba',
  enDispositivo: true,
  subeAudio: false,
  transcribir: async (muestras) => {
    muestras.fill(0)
    return 'turno catorce'
  },
}

test('los subtítulos se pausan, se borran y no pasan del tamaño', () => {
  let estado = estadoSubInicial()
  assert.equal(escalaDe(estado), ESCALAS[1])
  estado = agregarSub(estado, { texto: 'Turno catorce', coincide: true, detalle: 'Julieta González · 14' })
  assert.equal(estado.lineas.length, 1)
  assert.equal(estado.lineas[0]!.coincide, true)
  estado = conPausa(estado, true)
  estado = agregarSub(estado, { texto: 'otra frase', coincide: false, detalle: '' })
  assert.equal(estado.lineas.length, 1)
  estado = conPausa(estado, false)
  estado = agregarSub(estado, { texto: '   ', coincide: false, detalle: '' })
  assert.equal(estado.lineas.length, 1)
  for (let i = 0; i < 10; i++) estado = conEscala(estado, 1)
  assert.equal(escalaDe(estado), ESCALAS.at(-1))
  for (let i = 0; i < 10; i++) estado = conEscala(estado, -1)
  assert.equal(escalaDe(estado), ESCALAS[0])
  estado = sinLineas(estado)
  assert.equal(estado.lineas.length, 0)
  assert.equal(estado.pausa, false)
})

test('el plugin local recibe PCM y el buffer queda en cero', () => {
  assert.equal(fijarPluginLocal({ ...local, subeAudio: true } as unknown as EdgeAsrPlugin), false)
  assert.equal(fijarPluginLocal(local), true)
  assert.equal(fijarPluginLocal(null), true)
  const toma = new TomaLocal(16000)
  const frame = new Float32Array(1600).fill(0.2)
  assert.equal(toma.push(frame, true, 100), null)
  const cerrado = toma.push(new Float32Array(160), false, 500)
  assert.ok(cerrado && cerrado.length > 1000)
  assert.ok(cerrado.some((x) => x !== 0))
  vaciarPcm(cerrado)
  assert.ok(cerrado.every((x) => x === 0))
})

test('los subtítulos están en la página, con contraste y sin almacenamiento', () => {
  const html = readFileSync('demo/index.html', 'utf8')
  assert.match(html, /id="subtitulos"[^>]*role="log"/)
  assert.match(html, /aria-live="polite"/)
  assert.match(html, /id="sub-pausa"/)
  assert.match(html, /id="sub-borrar"/)
  assert.match(html, /id="sub-menor"/)
  assert.match(html, /id="sub-mayor"/)
  const css = readFileSync('demo/demo.css', 'utf8')
  const bloque = css.match(/\.subtitulos p\.coincide\s*\{[^}]+\}/)
  assert.ok(bloque)
  assert.match(bloque[0], /background:\s*#ffd400/)
  assert.match(bloque[0], /color:\s*#000/)
  const texto = css.match(/\.subtitulos\s*\{[^}]+\}/)
  assert.ok(texto)
  assert.match(texto[0], /color:\s*#14202b/)
  assert.match(texto[0], /background:\s*#fffdf8/)
  for (const ruta of ['demo/src/subtitulos.ts', 'demo/src/toma-local.ts', 'demo/src/main.ts']) {
    const src = readFileSync(ruta, 'utf8')
    assert.equal(src.includes('localStorage'), false, ruta)
    assert.equal(src.includes('sessionStorage'), false, ruta)
  }
  assert.match(html, /connect-src 'none'/)
})
