import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { avisoDePrueba, solicitarPrueba } from '../lib/prueba-aviso.ts'

const token = 'ficticio'
const pruebaId = '455e1e25-0000-4000-8000-000000000001'
const pedido = { pruebaId, endpoint: 'https://fcm.googleapis.com/ficticio' }
const sub = { endpoint: pedido.endpoint, keys: { p256dh: 'ejemplo', auth: 'ejemplo' } }
const reservar = async () => ({ push_sub: sub })
const prohibido = async (): Promise<never> => assert.fail('No debía ejecutarse')

test('una prueba aceptada solo utiliza la suscripción guardada y no confirma la recepción', async () => {
  const r = await solicitarPrueba(token, 'esperando', pedido, reservar, async (destino, aviso) => {
    assert.equal(destino, sub)
    assert.equal(aviso.pruebaId, pruebaId)
    assert.match(aviso.titulo, /Prueba/)
    assert.match(aviso.etiqueta, /^prueba-/)
    assert.ok(!aviso.cuerpo.includes(token))
    return 'enviado'
  })
  assert.deepEqual(r, { status: 202, respuesta: { aceptada: true, pruebaId } })
})

test('solo un turno en espera puede solicitar la prueba con identificador válido', async () => {
  for (const estado of ['llamado', 'atendido', 'cancelado', 'ausente']) {
    assert.equal((await solicitarPrueba(token, estado, pedido, prohibido, prohibido)).status, 409)
  }
  for (const body of [{}, { ...pedido, pruebaId: 'otro' }, { ...pedido, endpoint: '' }]) {
    assert.equal((await solicitarPrueba(token, 'esperando', body, prohibido, prohibido)).status, 400)
  }
})

test('sin reserva o con otra suscripción no hay envío', async () => {
  const r = await solicitarPrueba(token, 'esperando', pedido, async () => null, prohibido)
  assert.equal(r.status, 429)
  assert.equal(r.reintento, 60)
  const otro = { ...pedido, endpoint: pedido.endpoint + '-otro' }
  assert.equal((await solicitarPrueba(token, 'esperando', otro, reservar, prohibido)).status, 409)
  assert.equal((await solicitarPrueba(token, 'esperando', pedido, async () => ({ push_sub: null }), prohibido)).status, 409)
})

test('una suscripción vencida o una falla del proveedor no se presentan como envío aceptado', async () => {
  for (const resultado of ['vencida', 'apagado', 'error'] as const) {
    const r = await solicitarPrueba(token, 'esperando', pedido, reservar, async () => resultado)
    assert.equal(r.status, resultado === 'vencida' ? 410 : 503)
    assert.deepEqual(r.respuesta, { error: resultado })
  }
})

function simularWorker() {
  const mensajes: string[] = []
  const mostrar = Promise.withResolvers<void>()
  let push!: (event: { data: { json: () => unknown }; waitUntil: (p: Promise<void>) => void }) => void
  const self = {
    addEventListener(tipo: string, fn: typeof push) { if (tipo === 'push') push = fn },
    registration: { showNotification: () => mostrar.promise },
    clients: { matchAll: async () => ['ficticio', 'otro'].map(turno => ({
      url: 'https://example.invalid/t/' + turno,
      postMessage: (m: { tipo: string; pruebaId?: string }) => mensajes.push([turno, m.tipo, m.pruebaId].join('/')),
    })) },
  }
  runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, URL })
  function recibir(aviso: unknown) {
    let promesa!: Promise<void>
    push({ data: { json: () => aviso }, waitUntil(p) { promesa = p } })
    return promesa
  }
  return { recibir, mensajes, mostrar }
}

test('el worker espera al sistema y solo avisa a la página del turno correcto', async () => {
  const { recibir, mensajes, mostrar } = simularWorker()
  const entrega = recibir(avisoDePrueba(token, pruebaId))
  assert.equal(mensajes.length, 0)
  mostrar.resolve()
  await entrega
  assert.deepEqual(mensajes, [`ficticio/prueba-recibida/${pruebaId}`])
})

test('si falla la notificación el worker no devuelve un recibo', async () => {
  const { recibir, mensajes, mostrar } = simularWorker()
  const entrega = recibir(avisoDePrueba(token, pruebaId))
  mostrar.reject(new Error('Sin permiso'))
  await assert.rejects(entrega, /Sin permiso/)
  assert.equal(mensajes.length, 0)
})

test('un llamado real sigue despertando las consultas de las pestañas', async () => {
  const { recibir, mensajes, mostrar } = simularWorker()
  mostrar.resolve()
  await recibir({ etiqueta: 'turno-real', url: '/t/ficticio' })
  assert.deepEqual(mensajes, ['ficticio/te-llaman/', 'otro/te-llaman/'])
})
