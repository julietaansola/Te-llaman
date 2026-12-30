// Escribe los SVG estáticos de la marca a partir de lib/numerito.ts: `npm run marca`.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { archivos } from '../lib/numerito.ts'

for (const [ruta, contenido] of Object.entries(archivos())) {
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, contenido + '\n')
  console.log(ruta)
}
