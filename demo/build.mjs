import * as esbuild from 'esbuild'
import { cpSync, mkdirSync, rmSync, statSync } from 'node:fs'

rmSync('demo/dist', { recursive: true, force: true })
mkdirSync('demo/dist', { recursive: true })

await esbuild.build({
  entryPoints: ['demo/src/main.ts'],
  bundle: true,
  outfile: 'demo/dist/app.js',
  format: 'esm',
  target: 'es2022',
  platform: 'browser',
  minify: true,
  legalComments: 'none',
  sourcemap: false,
})

cpSync('demo/index.html', 'demo/dist/index.html')
cpSync('demo/demo.css', 'demo/dist/demo.css')
cpSync('demo/marca', 'demo/dist/marca', { recursive: true })
cpSync('app/fuentes', 'demo/dist/marca', { recursive: true })

for (const file of ['index.html', 'research.css']) {
  cpSync(`demo/research/${file}`, `demo/dist/research/${file}`)
}

const js = statSync('demo/dist/app.js').size
const css = statSync('demo/dist/demo.css').size
console.log(`demo/dist listo · app.js ${js} B · demo.css ${css} B`)
