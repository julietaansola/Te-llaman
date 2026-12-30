import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { archivos, escribir, numerito, svg } from '../lib/numerito.ts'

test('el papelito escribe cualquier número de turno completo y sin salirse', () => {
  for (const texto of ['1', '7', '47', '305', '689', '1204', '88888']) {
    const signos = escribir(texto)
    assert.equal(signos.length, texto.length, texto)
    for (const { mover } of signos) {
      const [, x] = mover!.match(/translate\((-?[\d.]+)/)!
      assert.ok(Math.abs(Number(x)) <= 120, `${texto} se sale del papelito`)
    }
  }
})

test('si un signo no está dibujado no muestra un número incompleto', () => {
  assert.deepEqual(escribir('A-14'), [])
  assert.deepEqual(escribir(''), [])
})

test('las líneas toman el color del texto, para el modo oscuro y el destello', () => {
  for (const pose of ['leer', 'correr', 'saludar', 'serio', 'cara'] as const) {
    assert.match(svg(numerito(pose, '47')), /stroke="currentColor"/)
  }
})

test('los SVG de la marca están al día con el dibujo (npm run marca)', () => {
  for (const [ruta, contenido] of Object.entries(archivos())) {
    assert.equal(readFileSync(ruta, 'utf8').trim(), contenido, `${ruta} quedó viejo`)
  }
})

function archivosDe(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre)
    return statSync(ruta).isDirectory() ? archivosDe(ruta) : [ruta]
  })
}

test('Te llaman Research conserva su identidad propia: sin mascota ni estilos de la app', () => {
  for (const ruta of [...archivosDe('research'), ...archivosDe('demo/research')]) {
    assert.doesNotMatch(readFileSync(ruta, 'utf8'), /numerito|gabarito|demo\.css|\/marca\//i, ruta)
  }
})
