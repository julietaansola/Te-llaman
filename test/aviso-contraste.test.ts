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

test('los textos y el foco pasan AA en modo claro y oscuro', () => {
  const css = readFileSync('app/globals.css', 'utf8')
  const [claro, oscuro] = [...css.matchAll(/:root \{([^}]+)\}/g)].map((m) => m[1]!)
  const valor = (bloque: string, nombre: string) => {
    const m = bloque.match(new RegExp(`--${nombre}:\\s*(#[0-9a-fA-F]{6})`))
    assert.ok(m, `falta --${nombre}`)
    return m[1]!
  }
  for (const bloque of [claro!, oscuro!]) {
    for (const fondo of ['fondo', 'fondo-2']) {
      for (const [frente, minimo] of [['tinta', 7], ['tinta-suave', 7], ['ok', 4.5], ['peligro', 4.5], ['foco', 3]] as const) {
        const ratio = contraste(valor(bloque, frente), valor(bloque, fondo))
        assert.ok(ratio >= minimo, `${frente} sobre ${fondo}: ${ratio.toFixed(2)} < ${minimo}`)
      }
    }
    assert.ok(contraste(valor(bloque, 'sobre-marca'), valor(bloque, 'marca')) >= 7)
  }
})
