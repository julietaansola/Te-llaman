import { correrBench, tablaMarkdown } from './evaluar.ts'
import { VOZ_DBFS } from './sintesis.ts'

const ci = process.argv.includes('--ci')
const informe = correrBench(ci)
console.log(ci ? 'Corrida chica (CI)' : `Corrida completa, voz ${VOZ_DBFS} dBFS`)
console.log(tablaMarkdown(informe))
console.log('')
console.log(`Errores: ${informe.errores.length}`)
for (const e of informe.errores) {
  console.log(`- ${e.tipo} ${e.id} @ ${e.snrDb} dB · matcher ${e.matcher} (${e.motivo}) · VAD ${e.vadHabla ? 'sí' : 'no'}`)
}
if (!ci) {
  const baja = correrBench(false, -55)
  console.log('')
  console.log('Misma corrida con la voz a −55 dBFS')
  console.log(tablaMarkdown(baja))
}
