import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pluginEsLocal, type EdgeAsrPlugin } from '../demo/src/engine/index.ts'

function archivosTs(dir: string): string[] {
  const out: string[] = []
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre)
    if (statSync(ruta).isDirectory()) out.push(...archivosTs(ruta))
    else if (nombre.endsWith('.ts')) out.push(ruta)
  }
  return out
}

function sinComentarios(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

test('la demo no tiene llamadas de red en el código que corre en el navegador', () => {
  const prohibido = /\bfetch\s*\(|\bXMLHttpRequest\b|\bsendBeacon\s*\(|\bnew\s+WebSocket\b|\bnew\s+EventSource\b|\bimport\s*\(\s*['"]https?:/
  for (const ruta of archivosTs('demo/src')) {
    const limpio = sinComentarios(readFileSync(ruta, 'utf8'))
    assert.equal(prohibido.test(limpio), false, `${ruta} abre una conexión`)
  }
})

test('un plugin que sube audio no se acepta, aunque diga que es local', () => {
  const local: EdgeAsrPlugin = {
    id: 'prueba',
    enDispositivo: true,
    subeAudio: false,
    transcribir: async (muestras) => {
      muestras.fill(0)
      return ''
    },
  }
  assert.equal(pluginEsLocal(local), true)
  const remoto = { ...local, subeAudio: true } as unknown as EdgeAsrPlugin
  assert.equal(pluginEsLocal(remoto), false)
  const sinFuncion = { ...local, transcribir: 'no' } as unknown as EdgeAsrPlugin
  assert.equal(pluginEsLocal(sinFuncion), false)
})
