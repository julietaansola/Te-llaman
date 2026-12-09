import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diaLocal, slugDesde, generarToken, calcularMetricas, ordenarCola, limpiarTexto, duracionLegible } from '../lib/reglas.ts'
import type { TurnoPanel } from '../lib/types.ts'

test('diaLocal usa la zona horaria de la sede', () => {
  // 02:30 UTC del 8/12 todavía es 7/12 en Buenos Aires (UTC-3)
  assert.equal(diaLocal(new Date('2026-12-08T02:30:00Z'), 'America/Argentina/Buenos_Aires'), '2026-12-07')
  assert.equal(diaLocal(new Date('2026-12-08T03:30:00Z'), 'America/Argentina/Buenos_Aires'), '2026-12-08')
})

test('slugDesde quita acentos y símbolos', () => {
  assert.equal(slugDesde('Guardia Hospital Piñero'), 'guardia-hospital-pinero')
  assert.equal(slugDesde('  CAPS Nº 5 — Villa 21  '), 'caps-n-5-villa-21')
})

test('generarToken es largo y distinto cada vez', () => {
  const a = generarToken(), b = generarToken()
  assert.equal(a.length, 32)
  assert.notEqual(a, b)
  assert.match(a, /^[A-Za-z0-9_-]+$/)
})

test('limpiarTexto corta y saca caracteres de control', () => {
  assert.equal(limpiarTexto('  Ana\n\tMaría ', 40), 'Ana María')
  assert.equal(limpiarTexto('x'.repeat(100), 10).length, 10)
  assert.equal(limpiarTexto(undefined, 10), '')
})

const base = (p: Partial<TurnoPanel>): TurnoPanel => ({
  id: crypto.randomUUID(), numero: 1, alias: null, aviso_visual: false, estado: 'esperando', box: null, llamados: 0,
  creado_at: '2026-12-07T10:00:00Z', llamado_at: null, confirmado_at: null, finalizado_at: null, ...p,
})

test('calcularMetricas mide ausentes, respuesta y espera', () => {
  const m = calcularMetricas([
    base({ numero: 1, estado: 'atendido', llamados: 1, llamado_at: '2026-12-07T10:10:00Z', confirmado_at: '2026-12-07T10:10:20Z' }),
    base({ numero: 2, estado: 'atendido', llamados: 2, llamado_at: '2026-12-07T10:20:00Z', confirmado_at: '2026-12-07T10:21:00Z' }),
    base({ numero: 3, estado: 'ausente', llamados: 3, llamado_at: '2026-12-07T10:30:00Z' }),
    base({ numero: 4, estado: 'esperando' }),
  ])
  assert.equal(m.total, 4)
  assert.equal(m.atendidos, 2)
  assert.equal(m.ausentes, 1)
  assert.equal(m.esperando, 1)
  assert.equal(m.porcentajeAusentes, 33)
  assert.equal(m.respuestaMediana, 40) // mediana de 20 s y 60 s
  assert.equal(m.esperaMediana, 1200) // 10, 20 y 30 min
  assert.equal(m.rellamados, 2)
})

test('calcularMetricas sin datos no inventa números', () => {
  const m = calcularMetricas([])
  assert.equal(m.porcentajeAusentes, null)
  assert.equal(m.respuestaMediana, null)
  assert.equal(duracionLegible(m.respuestaMediana), '—')
})

test('ordenarCola pone primero a los llamados', () => {
  const orden = ordenarCola([
    base({ numero: 3 }), base({ numero: 1, estado: 'atendido' }), base({ numero: 2, estado: 'llamado' }), base({ numero: 4 }),
  ]).map((t) => t.numero)
  assert.deepEqual(orden, [2, 3, 4, 1])
})

test('duracionLegible', () => {
  assert.equal(duracionLegible(42), '42 s')
  assert.equal(duracionLegible(600), '10 min')
  assert.equal(duracionLegible(3900), '1 h 5 min')
})

import { generarClaveApi, hashClave, claveDesdeEncabezado } from '../lib/reglas.ts'

test('claves de API: formato, hash estable y lectura del encabezado', async () => {
  const k = generarClaveApi()
  assert.match(k, /^tl_[A-Za-z0-9_-]{43}$/)
  assert.equal(await hashClave(k), await hashClave(k))
  assert.notEqual(await hashClave(k), await hashClave(generarClaveApi()))
  assert.equal((await hashClave('x')).length, 64)
  assert.equal(claveDesdeEncabezado(`Bearer ${k}`), k)
  assert.equal(claveDesdeEncabezado(k), null)
  assert.equal(claveDesdeEncabezado('Bearer otra-cosa'), null)
  assert.equal(claveDesdeEncabezado(null), null)
})
