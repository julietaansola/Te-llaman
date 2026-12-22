import assert from 'node:assert/strict'
import test from 'node:test'
import { intentoVigente, vincularAvisos } from '../lib/avisos.ts'

const sub = { expirationTime: null, toJSON: () => ({ endpoint: 'https://example.invalid' }) } as unknown as PushSubscription

test('una autorización previa sin suscripción no alcanza', async () => {
  for (const s of [null, { ...sub, expirationTime: 1 } as PushSubscription]) {
    assert.equal(await vincularAvisos(async () => s, async () => assert.fail()), 'sin-activar')
  }
})

test('una suscripción se vincula a cada turno y requiere aceptación del servidor', async () => {
  const eventos: string[] = []
  for (const token of ['primero', 'segundo']) {
    const resultado = await vincularAvisos(async () => sub, async json => {
      assert.deepEqual(json, sub.toJSON())
      eventos.push(token)
      return token === 'primero'
    })
    assert.equal(resultado, token === 'primero' ? 'activos' : 'solo-pantalla')
  }
  assert.deepEqual(eventos, ['primero', 'segundo'])
  assert.equal(await vincularAvisos(async () => sub, async () => { throw new Error('offline') }), 'solo-pantalla')
})

test('un toque atrasado no confirma el destino del segundo llamado', () => {
  for (const valor of [undefined, null, '2', 0, 1, -1, 3, 1.5]) assert.equal(intentoVigente(valor, 2), false)
  assert.equal(intentoVigente(2, 2), true)
})
