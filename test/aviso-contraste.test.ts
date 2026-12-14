import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

function lin(c: number): number {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

function contraste(frente: string, fondo: string): number {
  const L = (hex: string) => {
    const n = parseInt(hex.slice(1), 16)
    return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  }
  const a = L(frente)
  const b = L(fondo)
  const [claro, oscuro] = a > b ? [a, b] : [b, a]
  return (claro + 0.05) / (oscuro + 0.05)
}

test('la etiqueta "Llamado" supera 4.5:1 sobre el amarillo de alerta', () => {
  const css = readFileSync('app/globals.css', 'utf8')
  const bloque = css.match(/\.etiqueta\.estado-llamado\s*\{[^}]+\}/)
  assert.ok(bloque, 'falta la regla .etiqueta.estado-llamado')
  const color = bloque[0].match(/color:\s*(#[0-9a-fA-F]{6})/)
  assert.ok(color, 'la etiqueta no declara un color en hex')
  const fondo = css.match(/--alerta:\s*(#[0-9a-fA-F]{6})/)
  assert.ok(fondo, 'falta --alerta')
  const ratio = contraste(color[1], fondo[1])
  assert.ok(ratio >= 4.5, `contraste ${ratio.toFixed(2)} < 4.5`)
})
