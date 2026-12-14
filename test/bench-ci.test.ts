import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LLAMADOS } from '../bench/corpus.ts'
import { correrBench } from '../bench/evaluar.ts'

test('la corrida chica es determinista y las cuentas cierran', () => {
  const a = correrBench(true)
  const b = correrBench(true)
  assert.deepEqual(a.snr, [30, 0])
  assert.ok(a.trials.length >= 8)
  assert.equal(a.trials.length, b.trials.length)
  for (let i = 0; i < a.trials.length; i++) {
    assert.equal(a.trials[i]!.alerta, b.trials[i]!.alerta)
    assert.equal(a.trials[i]!.vadAntes, b.trials[i]!.vadAntes)
    assert.equal(a.trials[i]!.latenciaDeteccionMs, b.trials[i]!.latenciaDeteccionMs)
    assert.equal(a.trials[i]!.matcher, b.trials[i]!.matcher)
  }
  for (const fila of a.porSnr) {
    assert.equal(fila.aciertos + fila.omisiones + fila.falsasAlarmas + fila.rechazos, fila.llamados)
    if (fila.recall !== null) assert.ok(fila.recall >= 0 && fila.recall <= 1)
    if (fila.falsaAlarma !== null) assert.ok(fila.falsaAlarma >= 0 && fila.falsaAlarma <= 1)
    assert.ok((fila.latenciaComputoMedianaMs ?? 0) >= 0)
  }
})

test('el set no trae datos personales ni llamados vacíos', () => {
  assert.ok(LLAMADOS.length >= 12)
  for (const l of LLAMADOS) {
    assert.ok(l.texto.trim().length > 8)
    assert.equal(l.texto.includes('@'), false)
    assert.equal(/\d{7,}/.test(l.texto), false)
    assert.equal(typeof l.paraElPerfil, 'boolean')
  }
})
