import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { vigilarTurno, type ConexionTurno, LIMITE_CONSULTA_MS } from '../lib/conexion-turno.ts'
import type { TurnoPublico } from '../lib/types.ts'

const turno: TurnoPublico = {
  numero: 8, estado: 'esperando', box: null, llamados: 0,
  llamado_at: null, confirmado_at: null, delante: 1, vencido: false,
  sede: { nombre: 'Sala de prueba', slug: 'prueba' },
}
const llamado = { ...turno, estado: 'llamado', box: 'Box 1', llamados: 1, llamado_at: '10:00' } as const

function preparar(t: TestContext, leer: (signal: AbortSignal) => Promise<unknown>) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1000 })
  const lecturas: TurnoPublico[] = []
  const estados: ConexionTurno[] = []
  const control = vigilarTurno(turno, leer, valor => lecturas.push(valor), estado => estados.push(estado))
  t.after(control.detener)
  return { ...control, lecturas, estados, estado: () => estados.at(-1) }
}

test('un corte conserva la hora y el destino hasta que el servidor informa el nuevo llamado', async t => {
  const segundo = { ...llamado, llamados: 2, box: 'Box 2' }
  let respuesta: unknown = llamado
  const c = preparar(t, async () => respuesta)
  await c.actualizar()
  assert.deepEqual(c.estado(), { estado: 'actualizado', ultimaLectura: 1000 })
  c.corte()
  t.mock.timers.tick(100)
  respuesta = segundo
  const pendiente = c.actualizar()
  assert.deepEqual(c.estado(), { estado: 'demorado', ultimaLectura: 1000 })
  assert.deepEqual(c.lecturas, [llamado])
  await pendiente
  assert.deepEqual(c.estado(), { estado: 'actualizado', ultimaLectura: 1100 })
  assert.deepEqual(c.lecturas, [llamado, segundo])
})

test('una consulta colgada vence, sin acumular pedidos, y se recupera automáticamente', async t => {
  const peticiones: AbortSignal[] = []
  const c = preparar(t, signal => {
    peticiones.push(signal)
    return peticiones.length === 1 ? new Promise(() => {}) : Promise.resolve(turno)
  })
  void c.actualizar()
  t.mock.timers.tick(LIMITE_CONSULTA_MS - 1)
  assert.equal(peticiones.length, 1)
  assert.equal(peticiones[0].aborted, false)
  t.mock.timers.tick(1)
  assert.equal(peticiones[0].aborted, true)
  assert.deepEqual(c.estado(), { estado: 'demorado', ultimaLectura: null })
  await Promise.resolve()
  if (!c.lecturas.length) t.mock.timers.tick(3000)
  await Promise.resolve()
  assert.equal(c.estado()?.estado, 'actualizado')
  assert.deepEqual(c.lecturas, [turno])
})

test('una lectura vieja no pisa un aviso urgente ni cambia la conexión', async t => {
  const vieja = Promise.withResolvers<unknown>()
  let primera = true
  const c = preparar(t, async () => {
    if (primera) { primera = false; return vieja.promise }
    return llamado
  })
  const anterior = c.actualizar()
  await c.actualizar()
  vieja.resolve(turno)
  await anterior
  assert.deepEqual(c.lecturas, [llamado])
  assert.equal(c.estados.length, 1)
})

test('errores de red, respuestas incompletas, de otro turno o con menos llamados no renuevan la hora', async t => {
  let dato: unknown = llamado
  const c = preparar(t, async () => {
    if (dato instanceof Error) throw dato
    return dato
  })
  await c.actualizar()
  t.mock.timers.tick(500)
  for (dato of [new Error('503'), null, {}, { ...llamado, numero: 9 }, { ...llamado, box: null }, turno]) {
    await c.actualizar()
    assert.deepEqual(c.estado(), { estado: 'demorado', ultimaLectura: 1000 })
  }
  assert.deepEqual(c.lecturas, [llamado])
})

test('al volver de una suspensión marca datos viejos hasta recibir otra lectura', async t => {
  const c = preparar(t, async () => turno)
  await c.actualizar()
  t.mock.timers.setTime(61000)
  const recarga = c.actualizar()
  assert.deepEqual(c.estado(), { estado: 'demorado', ultimaLectura: 1000 })
  await recarga
  assert.deepEqual(c.estado(), { estado: 'actualizado', ultimaLectura: 61000 })
})

test('si el reloj avanzó durante una suspensión, una respuesta fuera de plazo no cuenta', async t => {
  const c = preparar(t, async () => turno)
  const p = c.actualizar()
  t.mock.timers.setTime(61000)
  await p
  assert.equal(c.estado()?.estado, 'demorado')
  assert.deepEqual(c.lecturas, [])
})

test('al cerrar la página se cancelan los reintentos y se descartan respuestas pendientes', async t => {
  let cantidad = 0
  const c = preparar(t, async () => { cantidad++; return turno })
  const p = c.actualizar()
  c.detener()
  await p
  await c.actualizar()
  t.mock.timers.tick(30000)
  assert.equal(cantidad, 1)
  assert.deepEqual(c.lecturas, [])
  assert.deepEqual(c.estados, [])
})

test('varios avisos que reinician la consulta no dejan el turno actualizado indefinidamente', async t => {
  let primero = true
  const c = preparar(t, async () => {
    if (primero) { primero = false; return turno }
    return new Promise<never>(() => {})
  })
  await c.actualizar()
  for (let i = 0; i < 3; i++) {
    t.mock.timers.tick(4000)
    void c.actualizar()
  }
  assert.deepEqual(c.estado(), { estado: 'demorado', ultimaLectura: 1000 })
})
