import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { indicePorTecla } from '../demo/src/teclas.ts'

test('las flechas recorren un tablist y las demás teclas no', () => {
  assert.equal(indicePorTecla(0, 2, 'ArrowRight'), 1)
  assert.equal(indicePorTecla(1, 2, 'ArrowRight'), 0)
  assert.equal(indicePorTecla(0, 2, 'ArrowLeft'), 1)
  assert.equal(indicePorTecla(1, 2, 'Home'), 0)
  assert.equal(indicePorTecla(0, 2, 'End'), 1)
  assert.equal(indicePorTecla(0, 2, 'Enter'), null)
  assert.equal(indicePorTecla(0, 0, 'Home'), null)
})

test('las subpestañas de la sala son tabs de verdad', () => {
  const html = readFileSync('demo/index.html', 'utf8')
  const apertura = (id: string) => {
    const m = html.match(new RegExp(`<(?:button|section)\\b[^>]*\\bid="${id}"[^>]*>`))
    assert.ok(m, `falta #${id}`)
    return m[0]
  }
  for (const id of ['subtab-recepcion', 'subtab-paciente']) {
    const tag = apertura(id)
    assert.match(tag, /role="tab"/)
    assert.match(tag, /aria-controls="panel-/)
  }
  assert.match(apertura('subtab-paciente'), /tabindex="-1"/)
  assert.match(apertura('panel-recepcion'), /role="tabpanel"/)
  assert.match(apertura('panel-paciente'), /role="tabpanel"/)
  assert.match(html, /data-i18n-aria="salaTabs"/)
})
