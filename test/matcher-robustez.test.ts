import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extraerLlamado, parsearNumeroHablado, similitudNombre, PERFIL_DEMO } from '../demo/src/engine/index.ts'

test('no confunde pares que solo cambian en género o en un sufijo', () => {
  for (const [a, b] of [
    ['Juan', 'Juana'],
    ['Martín', 'Martina'],
    ['María', 'Mario'],
    ['Paula', 'Paulo'],
    ['Andrés', 'Andrea'],
    ['Juan Pérez', 'Juana Pérez'],
  ] as const) {
    assert.ok(similitudNombre(a, b) < 0.8, `${a} / ${b} = ${similitudNombre(a, b)}`)
  }
  assert.equal(similitudNombre('Julieta González', 'Yulieta Gonsales'), 1)
  assert.ok(similitudNombre('Julieta González', 'Julieta González Pérez') >= 0.99)
})

test('un nombre de una palabra no absorbe un nombre más largo, y las partículas sí se ignoran', () => {
  assert.ok(similitudNombre('Ana', 'Ana María') < 0.8)
  assert.equal(similitudNombre('Ana', 'Ana'), 1)
  assert.equal(similitudNombre('María del Carmen', 'María Carmen'), 1)
  assert.equal(similitudNombre('María de León', 'María León'), 1)
  assert.ok(similitudNombre('De León', 'León') < 0.8)
  assert.equal(similitudNombre('María y José', 'María José'), 1)
})

test('la preposición "a" no convierte el turno 14 en la serie A', () => {
  const perfil = { ticket: '14', nombre: 'Julieta González' }
  for (const frase of ['pasar a catorce', 'llamando a catorce', 'a catorce']) {
    const r = extraerLlamado(frase, perfil)
    assert.equal(r.ticket, '14', frase)
    assert.equal(r.ticketCoincide, true, frase)
    assert.equal(r.decision, 'MATCH', frase)
  }
  const serie = extraerLlamado('a catorce', { ticket: 'A-14', nombre: 'Julieta González' })
  assert.equal(serie.ticket, 'A-14')
  assert.equal(serie.ticketCoincide, true)
  assert.equal(serie.decision, 'MATCH')
  const mayuscula = extraerLlamado('A catorce', perfil)
  assert.equal(mayuscula.ticket, 'A-14')
})

test('números hablados con "y", y confusiones típicas del reconocedor', () => {
  assert.equal(parsearNumeroHablado('diez y seis'), 16)
  assert.equal(parsearNumeroHablado('veinte y uno'), 21)
  assert.equal(parsearNumeroHablado('ciento y cuatro'), 104)
  assert.equal(parsearNumeroHablado('ciento cuatro'), 104)
  assert.equal(parsearNumeroHablado('treinta y cuatro'), 34)
  assert.equal(parsearNumeroHablado('katorce'), 14)
  assert.equal(parsearNumeroHablado('dose'), 12)
  assert.equal(parsearNumeroHablado('dos'), 2)
  assert.equal(parsearNumeroHablado('trese'), 13)
  assert.equal(parsearNumeroHablado('beinticuatro'), 24)
  assert.equal(parsearNumeroHablado('one hundred and four'), 104)
  assert.equal(parsearNumeroHablado('hola catorce'), null)

  const dieciseis = extraerLlamado('turno diez y seis, consultorio tres', { ticket: '16', nombre: 'Ana Paz' })
  assert.equal(dieciseis.ticket, '16')
  assert.equal(dieciseis.destino?.numero, 3)
  assert.equal(dieciseis.decision, 'MATCH')

  const katorce = extraerLlamado('katorce', { ticket: '14', nombre: 'Ana Paz' })
  assert.equal(katorce.ticket, '14')
  assert.equal(katorce.decision, 'MATCH')
})

test('un ticket de otra persona frena un nombre parcial, no un nombre completo', () => {
  const parcial = extraerLlamado('Ana María, número ocho', { ticket: '3', nombre: 'Ana' })
  assert.equal(parcial.decision, 'IGNORED')
  assert.equal(parcial.motivo, 'otro-paciente')

  const completo = extraerLlamado('Julieta González, número ocho', PERFIL_DEMO)
  assert.equal(completo.decision, 'MATCH')
  assert.equal(completo.motivo, 'nombre')
  assert.equal(completo.ticket, '8')
})
