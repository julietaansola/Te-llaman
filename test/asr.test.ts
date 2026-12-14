import { test } from 'node:test'
import assert from 'node:assert/strict'
import { iniciarReconocimiento } from '../demo/src/asr.ts'

test('reconocimiento local, sin depender de permisos ni audio real', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const eventos: string[] = []
  let arranques = 0
  let actual: Motor
  class Motor {
    get processLocally() { return this.local }
    set processLocally(valor: boolean) { this.local = valor }
    local = false
    onstart?: () => void
    onend?: () => void
    onerror?: (ev: { error: string }) => void
    start() {
      actual = this
      assert.equal(this.local, true)
      arranques++
    }
    abort() { this.onend?.() }
  }
  const abrir = () => iniciarReconocimiento('es-AR', () => {}, e => eventos.push(e), e => eventos.push(e))
  const w = { SpeechRecognition: class {} }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: w })
  t.after(() => { Reflect.deleteProperty(globalThis, 'window') })
  assert.equal(abrir(), null)
  w.SpeechRecognition = Motor
  const sesion = abrir()
  actual!.onstart?.()
  actual!.onend?.()
  assert.deepEqual(eventos, ['active', 'retry'])
  sesion?.detener()
  t.mock.timers.tick(20000)
  assert.equal(arranques, 1)

  abrir()
  for (const demora of [500, 1000, 2000]) {
    actual!.onstart?.()
    actual!.onend?.()
    t.mock.timers.tick(demora)
  }
  actual!.onend?.()
  assert.equal(eventos.at(-1), 'ended')
  assert.equal(arranques, 5)

  abrir()
  actual!.onerror?.({ error: 'not-allowed' })
  t.mock.timers.tick(20000)
  assert.equal(eventos.at(-1), 'not-allowed')
  assert.equal(arranques, 6)
  abrir()
  t.mock.timers.tick(10000)
  assert.equal(eventos.at(-1), 'timeout')
})
