import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  parsearNumeroHablado, normalizarFonetica, distanciaLevenshtein, similitudNombre,
  extraerLlamado, generarAlerta, FRASES_DEMO, PERFIL_DEMO, garantiaPrivacidad, MOTORES_ASR,
  medirOndaSintetica, dbDesdeRms, esHabla, UMBRAL_DB, destinoGrande,
} from '../demo/src/engine/index.ts'
import { salaInicial, entregarTurno, fijarPausa, llamarTurno, confirmarTurno, metricasSala } from '../demo/src/sala.ts'
import { mensajes } from '../demo/src/i18n.ts'

test('números hablados: catorce, veintiuno, ciento cuatro y la serie A', () => {
  assert.equal(parsearNumeroHablado('catorce'), 14)
  assert.equal(parsearNumeroHablado('veintiuno'), 21)
  assert.equal(parsearNumeroHablado('veintidós'), 22)
  assert.equal(parsearNumeroHablado('treinta y cuatro'), 34)
  assert.equal(parsearNumeroHablado('ciento cuatro'), 104)
  assert.equal(parsearNumeroHablado('doscientos cuatro'), 204)
  assert.equal(parsearNumeroHablado('a catorce'), 'A-14')
  assert.equal(parsearNumeroHablado('A-14'), 'A-14')
  assert.equal(parsearNumeroHablado('fourteen'), 14)
  assert.equal(parsearNumeroHablado('twenty-one'), 21)
  assert.equal(parsearNumeroHablado('one hundred and four'), 104)
  assert.equal(parsearNumeroHablado(''), null)
  assert.equal(parsearNumeroHablado('hola catorce'), null)
})

test('fonética rioplatense: seseo, yeísmo, box/bocs y Julieta/Yulieta', () => {
  assert.equal(normalizarFonetica('Julieta González'), normalizarFonetica('Yulieta Gonsales'))
  assert.equal(normalizarFonetica('Box'), normalizarFonetica('Bocs'))
  assert.equal(normalizarFonetica('calle'), normalizarFonetica('caye'))
  assert.equal(normalizarFonetica('López'), normalizarFonetica('Lopes'))
  for (const palabra of ['Julieta', 'González', 'Box', 'Bocs', 'Yulieta', 'Gonsales', 'calle']) {
    const clave = normalizarFonetica(palabra)
    assert.equal(normalizarFonetica(clave), clave)
  }
  assert.equal(distanciaLevenshtein('kitten', 'sitting'), 3)
  assert.equal(similitudNombre('Julieta González', 'Yulieta Gonsales'), 1)
  assert.ok(similitudNombre('Julieta González', 'María López') < 0.45)
})

test('llamado exacto, fonético y de otra persona', () => {
  const exacto = extraerLlamado(FRASES_DEMO.exacta, PERFIL_DEMO)
  assert.equal(exacto.decision, 'MATCH')
  assert.equal(exacto.motivo, 'ticket')
  assert.equal(exacto.ticket, '14')
  assert.equal(exacto.destino?.tipo, 'consultorio')
  assert.equal(exacto.destino?.numero, 3)
  assert.equal(exacto.nombre, null)

  const ruidoso = extraerLlamado(FRASES_DEMO.ruidosa, PERFIL_DEMO)
  assert.equal(ruidoso.decision, 'MATCH')
  assert.equal(ruidoso.motivo, 'nombre')
  assert.equal(ruidoso.ticket, null)
  assert.equal(ruidoso.destino?.tipo, 'box')
  assert.equal(ruidoso.destino?.numero, 2)
  assert.equal(ruidoso.claveFoneticaOida, ruidoso.claveFoneticaPerfil)
  assert.ok(ruidoso.similitudNombre >= 0.99)

  const ajeno = extraerLlamado(FRASES_DEMO.ajena, PERFIL_DEMO)
  assert.equal(ajeno.decision, 'IGNORED')
  assert.equal(ajeno.motivo, 'otro-paciente')
  assert.equal(ajeno.ticket, '8')
  assert.equal(ajeno.destino?.tipo, 'ventanilla')
  assert.equal(ajeno.destino?.numero, 1)
  assert.equal(ajeno.nombre, 'María López')
  assert.ok(ajeno.similitudNombre < 0.45)

  const serie = extraerLlamado('a catorce', { ticket: 'A-14', nombre: 'Julieta González' })
  assert.equal(serie.ticket, 'A-14')
  assert.equal(serie.ticketCoincide, true)
  assert.equal(serie.decision, 'MATCH')

  const en = extraerLlamado('Julieta Gonzalez, ticket fourteen, go to office three', PERFIL_DEMO)
  assert.equal(en.decision, 'MATCH')
  assert.equal(en.motivo, 'ticket-y-nombre')
  assert.equal(en.ticket, '14')
  assert.equal(en.destino?.tipo, 'consultorio')
  assert.equal(en.destino?.numero, 3)

  const vacio = extraerLlamado('   ', PERFIL_DEMO)
  assert.equal(vacio.decision, 'IGNORED')
  assert.equal(vacio.motivo, 'sin-senal')
})

test('lectura fácil determinista en cuatro registros', () => {
  const alerta = generarAlerta({
    nombre: 'Julieta González',
    ticket: '14',
    destino: { tipo: 'consultorio', numero: 3, crudo: 'consultorio tres' },
  })
  assert.deepEqual(alerta.claro, [
    'Te llaman.',
    'Sos Julieta González.',
    'Tu turno es el 14.',
    'Andá al consultorio 3.',
  ])
  assert.deepEqual(alerta.es, [
    'Te llaman, Julieta González.',
    'Turno 14.',
    'Pasá al consultorio 3.',
  ])
  assert.deepEqual(alerta.en, [
    "They're calling you, Julieta González.",
    'Ticket 14.',
    'Go to office 3.',
  ])
  assert.deepEqual(alerta.pt, [
    'Estão chamando você, Julieta González.',
    'Senha 14.',
    'Vá ao consultório 3.',
  ])
  assert.deepEqual(alerta, generarAlerta({
    nombre: 'Julieta González',
    ticket: '14',
    destino: { tipo: 'consultorio', numero: 3, crudo: 'consultorio tres' },
  }))
  assert.equal(destinoGrande({ tipo: 'box', numero: 2, crudo: 'box dos' }, 'es'), 'Box 2')
  assert.equal(destinoGrande({ tipo: 'box', numero: 2, crudo: 'box dos' }, 'en'), 'Box 2')
  assert.equal(destinoGrande({ tipo: 'ventanilla', numero: 1, crudo: 'ventanilla uno' }, 'en'), 'Window 1')
})

test('VAD y privacidad: umbral, 0 bytes, motores sin subida', () => {
  assert.equal(dbDesdeRms(1), 0)
  assert.ok(Math.abs(dbDesdeRms(0.1) - 20 * Math.log10(0.1)) < 1e-9)
  assert.equal(dbDesdeRms(0), -90)
  assert.equal(esHabla(-20), true)
  assert.equal(esHabla(-60), false)
  assert.equal(UMBRAL_DB, -45)
  const med = medirOndaSintetica(FRASES_DEMO.exacta)
  assert.equal(med.thresholdDb, -45)
  assert.ok(med.speechMs > 400)
  assert.ok(med.peakDb > UMBRAL_DB)
  assert.ok(med.peakDb <= 0)
  const g = garantiaPrivacidad()
  assert.deepEqual(g, { audioAlmacenadoMs: 0, bytesNube: 0, enDispositivo: 1 })
  assert.ok(MOTORES_ASR.every((m) => m.subeAudio === false && m.enDispositivo === true))
  assert.equal(MOTORES_ASR.find((m) => m.id === 'whisper-wasm')?.incluido, false)
})

test('la sala QR cuenta llamados, confirmación y turnos que no se pierden', () => {
  let sala = salaInicial()
  assert.equal(metricasSala(sala).llamados, 0)
  const pausada = llamarTurno(fijarPausa(sala, true), 14, { tipo: 'consultorio', numero: 3, crudo: 'consultorio 3' }, 1000)
  assert.equal(pausada.ok, false)
  assert.equal(pausada.estado.llamados, 0)
  const llamado = llamarTurno(sala, 14, { tipo: 'consultorio', numero: 3, crudo: 'consultorio 3' }, 1000)
  assert.equal(llamado.ok, true)
  sala = llamado.estado
  const conf = confirmarTurno(sala, 14, 4000)
  sala = conf.estado
  assert.equal(conf.latenciaMs, 3000)
  sala = entregarTurno(sala, 'Ana Paz', true)
  assert.equal(sala.turnos.at(-1)?.numero, 15)
  assert.equal(sala.celular, 15)
  const m = metricasSala(sala)
  assert.equal(m.llamados, 1)
  assert.equal(m.confirmados, 1)
  assert.equal(m.latenciaMediaMs, 3000)
  assert.equal(m.perdidasEvitadas, 1)
})

test('la demo estática no apunta assets a la raíz del dominio', () => {
  const html = readFileSync('demo/index.html', 'utf8')
  assert.match(html, /href="\.\/demo\.css"/)
  assert.match(html, /src="\.\/app\.js"/)
  assert.equal(html.includes('src="/'), false)
  assert.equal(html.includes('href="/'), false)
  assert.match(html, /connect-src 'none'/)
  const yml = readFileSync('.github/workflows/pages.yml', 'utf8')
  assert.match(yml, /actions\/configure-pages@/)
  assert.match(yml, /actions\/upload-pages-artifact@/)
  assert.match(yml, /actions\/deploy-pages@/)
  assert.match(yml, /demo\/dist/)
  assert.match(mensajes.en.banner, /Open source/)
  assert.match(mensajes.es.banner, /código abierto/)
})

test('el perfil puede usar un solo identificador sin heredar ejemplos', () => {
  const soloNombre = { nombre: 'Ana López', ticket: '' }
  const soloTurno = { nombre: '', ticket: '28' }
  assert.equal(extraerLlamado(FRASES_DEMO.exacta, soloNombre).decision, 'IGNORED')
  assert.equal(extraerLlamado(FRASES_DEMO.ruidosa, soloTurno).decision, 'IGNORED')
  assert.equal(extraerLlamado('Ana López, box dos', soloNombre).decision, 'MATCH')
  assert.equal(extraerLlamado('Turno 28, box dos', soloTurno).decision, 'MATCH')
})

test('los controles y textos de la demo resuelven en ambos idiomas', () => {
  const html = readFileSync('demo/index.html', 'utf8')
  const main = readFileSync('demo/src/main.ts', 'utf8')
  const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), m => m[1])
  assert.equal(new Set(ids).size, ids.length)
  for (const [, id] of main.matchAll(/\$\('([^']+)'\)/g)) assert.ok(ids.includes(id), id)
  for (const [, clave] of html.matchAll(/data-i18n(?:-placeholder)?="([^"]+)"/g)) {
    for (const idioma of Object.values(mensajes)) assert.ok(Object.hasOwn(idioma, clave), clave)
  }
})
