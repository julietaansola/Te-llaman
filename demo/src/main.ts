import { mensajes, type Clave, type Lang } from './i18n.ts'
import { FRASES_DEMO, extraerLlamado, generarAlerta, destinoGrande, garantiaPrivacidad, parsearTicketEscrito, type PerfilPaciente, type ResultadoLlamado, type TipoDestino, type Motivo } from './engine/index.ts'
import { UMBRAL_DB, type MedicionVad } from './engine/vad.ts'
import { animarSintetica, abrirMic, dibujar } from './audio.ts'
import { iniciarReconocimiento, reconocimientoLocalDisponible } from './asr.ts'
import {
  salaInicial, entregarTurno, fijarPausa, verCelular, llamarTurno, confirmarTurno, metricasSala,
  type EstadoSala, type TurnoSala,
} from './sala.ts'
import { indicePorTecla } from './teclas.ts'
import { agregarSub, conEscala, conPausa, escalaDe, estadoSubInicial, sinLineas, type EstadoSub, type LineaSub } from './subtitulos.ts'
import { pluginLocal, TomaLocal, vaciarPcm } from './toma-local.ts'
import { numerito, svg, type Pose } from '../../lib/numerito.ts'

const app = document.getElementById('app') as HTMLElement
const anuncio = document.getElementById('anuncio') as HTMLElement
let lang: Lang = 'es'
let generacion = 0
let animacion: { cancelar: () => void } | null = null
let simulando = false
let mic: { detener: () => void } | null = null
let asr: { detener: () => void } | null = null
let picoMic = -90
let hablaMic = 0
let ultimoFoco: HTMLElement | null = null
let tAlerta = 0
let sala: EstadoSala = salaInicial()
let avisoTel = ''
let ultimoResultado: ResultadoLlamado | null = null
let ultimaMed: MedicionVad | null = null
let ultimoOrigenAsr: 'idle' | 'simulado' | 'web-speech' | 'solo-vad' | 'plugin' = 'idle'
let subs: EstadoSub = estadoSubInicial()
let ultimoEstado: Clave | null = null
const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
if (reducido) document.documentElement.classList.add('sin-movimiento')

function t(clave: Clave): string {
  return mensajes[lang][clave]
}

function $(id: string): HTMLElement {
  const n = document.getElementById(id)
  if (!n) throw new Error(`falta #${id}`)
  return n
}

/** Dibujo decorativo: el número y el estado siguen como texto. */
function dibujarNumerito(id: string, pose: Pose, numero: string): void {
  $(id).innerHTML = svg(numerito(pose, numero))
}

function vibrar(): void {
  try { navigator.vibrate?.([300, 150, 300, 150, 500]) } catch { /* sin actuador */ }
}

function leerPerfil(): PerfilPaciente {
  const ticket = ($('perfil-ticket') as HTMLInputElement).value.trim()
  const nombre = ($('perfil-nombre') as HTMLInputElement).value.trim()
  return { ticket, nombre }
}

function ticketLegible(perfil: PerfilPaciente, oido: string | null): string {
  const p = parsearTicketEscrito(perfil.ticket)
  if (p.numero !== null) return p.letra ? `${p.letra}-${p.numero}` : String(p.numero)
  return oido || perfil.ticket || '—'
}

function textoPrivacidad(): string {
  const g = garantiaPrivacidad()
  return `${t('audioStored')}: ${g.audioAlmacenadoMs} ms · ${t('cloudBytes')}: ${g.bytesNube} B · ${t('onDevice')}: ${t('onDeviceValue')}`
}

function motivoClave(motivo: Motivo): Clave {
  if (motivo === 'ticket') return 'reasonTicket'
  if (motivo === 'nombre') return 'reasonName'
  if (motivo === 'ticket-y-nombre') return 'reasonBoth'
  if (motivo === 'otro-paciente') return 'reasonOther'
  return 'reasonNone'
}

function formatoMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(1)} s`
}

function aplicarIdioma(): void {
  document.documentElement.lang = lang === 'es' ? 'es-AR' : 'en'
  document.title = t('title')
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const clave = el.dataset.i18n as Clave
    if (clave in mensajes.es) el.textContent = t(clave)
  }
  for (const el of document.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]')) {
    const clave = el.dataset.i18nPlaceholder as Clave
    if (clave in mensajes.es) el.placeholder = t(clave)
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n-aria]')) {
    const clave = el.dataset.i18nAria as Clave
    if (clave in mensajes.es) el.setAttribute('aria-label', t(clave))
  }
  $('lang-es').setAttribute('aria-pressed', String(lang === 'es'))
  $('lang-en').setAttribute('aria-pressed', String(lang === 'en'))
  mostrarEscucha(escucha)
  const micBtn = $('btn-mic')
  micBtn.textContent = mic ? t('micStop') : t('mic')
  pintarVad(ultimaMed)
  pintarAsr(ultimoResultado?.transcript ?? null, ultimoOrigenAsr)
  pintarMatcher(ultimoResultado)
  if (ultimoEstado) $('estado-pipeline').textContent = t(ultimoEstado)
  const vacio = document.querySelector<HTMLElement>('#inspector-log [data-vacio]')
  if (vacio) vacio.textContent = t('logEmpty')
  $('priv-detalle').textContent = textoPrivacidad()
  pintarSubtitulos(true)
  pintarSala()
}

function pintarVad(med: MedicionVad | null, enVivo = false, dbAhora?: number): void {
  const det = $('vad-detalle')
  const lectura = $('vad-lectura')
  const meter = $('medidor') as HTMLMeterElement
  if (!med && dbAhora === undefined) {
    det.textContent = t('idleVad')
    lectura.textContent = `${t('threshold')}: ${UMBRAL_DB} dB`
    meter.value = -90
    return
  }
  const db = dbAhora ?? med?.peakDb ?? -90
  meter.value = Math.max(-90, Math.min(0, db))
  const habla = med ? med.speechMs : 0
  const pico = med ? med.peakDb : db
  const linea = `${t('speechFor')}: ${formatoMs(habla)} · ${t('threshold')}: ${UMBRAL_DB} dB · ${t('peak')}: ${Math.round(pico)} dB`
  lectura.textContent = enVivo ? `${Math.round(db)} dB · ${linea}` : linea
  det.textContent = linea
}

function filaDef(dl: HTMLDListElement, etiqueta: string, valor: string): void {
  const dt = document.createElement('dt')
  dt.textContent = etiqueta
  const dd = document.createElement('dd')
  dd.textContent = valor
  if (etiqueta === t('heardKey') || etiqueta === t('profileKey')) dd.className = 'clave'
  dl.append(dt, dd)
}

function pintarMatcher(resultado: ResultadoLlamado | null): void {
  const decision = $('match-decision')
  const caja = $('match-detalle')
  caja.replaceChildren()
  if (!resultado) {
    decision.textContent = ''
    decision.dataset.decision = ''
    caja.textContent = t('idleMatch')
    return
  }
  const esMatch = resultado.decision === 'MATCH'
  decision.textContent = esMatch ? t('decisionMatch') : t('decisionIgnored')
  decision.dataset.decision = resultado.decision
  const dl = document.createElement('dl')
  filaDef(dl, t('rawLabel'), resultado.transcript || '—')
  filaDef(dl, t('extractedTicket'), resultado.ticket ?? t('none'))
  filaDef(dl, t('extractedName'), resultado.nombre ?? t('none'))
  filaDef(dl, t('extractedDest'), resultado.destino ? `${resultado.destino.tipo} ${resultado.destino.numero ?? ''}`.trim() : t('none'))
  filaDef(dl, t('score'), resultado.similitudNombre.toFixed(2))
  filaDef(dl, t('heardKey'), resultado.claveFoneticaOida || '—')
  filaDef(dl, t('profileKey'), resultado.claveFoneticaPerfil || '—')
  caja.append(dl)
  const porQue = document.createElement('p')
  porQue.textContent = t(motivoClave(resultado.motivo))
  caja.append(porQue)
}

function pintarAsr(texto: string | null, origen: 'idle' | 'simulado' | 'web-speech' | 'solo-vad' | 'plugin'): void {
  const nodo = $('asr-detalle')
  if (origen === 'idle') {
    nodo.textContent = t('idleAsr')
    return
  }
  const motor = origen === 'simulado' ? t('asrSim')
    : origen === 'web-speech' ? `${t('asrSpeech')} (${lang === 'es' ? 'es-AR' : 'en-US'})`
    : origen === 'plugin' ? t('asrPlugin')
    : t('asrVadOnly')
  nodo.textContent = texto ? `${t('engineLabel')}: ${motor} — ${t('rawLabel')}: “${texto}”` : motor
}

function nodoLinea(linea: LineaSub): HTMLParagraphElement {
  const p = document.createElement('p')
  if (linea.coincide) p.className = 'coincide'
  p.append(document.createTextNode(linea.texto))
  if (linea.coincide) {
    const marca = document.createElement('strong')
    marca.className = 'marca-turno'
    marca.textContent = ` ${t('capYours')}${linea.detalle ? ` · ${linea.detalle}` : ''}`
    p.append(marca)
  }
  return p
}

function pintarSubtitulos(completo: boolean): void {
  const caja = $('subtitulos')
  caja.style.fontSize = `${escalaDe(subs)}rem`
  const pausa = $('sub-pausa')
  pausa.setAttribute('aria-pressed', String(subs.pausa))
  pausa.textContent = subs.pausa ? t('capResume') : t('capPause')
  if (!completo) return
  caja.replaceChildren()
  if (!subs.lineas.length) {
    const vacio = document.createElement('p')
    vacio.dataset.vacio = '1'
    vacio.textContent = t('capEmpty')
    caja.append(vacio)
    return
  }
  for (const linea of subs.lineas) caja.append(nodoLinea(linea))
}

function anotarSub(resultado: ResultadoLlamado, perfil: PerfilPaciente): void {
  const coincide = resultado.decision === 'MATCH'
  const detalle = coincide ? [perfil.nombre, ticketLegible(perfil, resultado.ticket)].filter(Boolean).join(' · ') : ''
  const antes = subs.lineas.length
  subs = agregarSub(subs, { texto: resultado.transcript, coincide, detalle })
  if (subs.lineas.length === antes) return
  const caja = $('subtitulos')
  caja.querySelector('[data-vacio]')?.remove()
  const linea = subs.lineas.at(-1)
  if (linea) caja.append(nodoLinea(linea))
}

function registrar(resultado: ResultadoLlamado): void {
  const log = $('inspector-log')
  const vacio = log.querySelector('[data-vacio]')
  if (vacio) vacio.remove()
  const li = document.createElement('li')
  const sello = document.createElement('span')
  sello.className = 'sello'
  sello.textContent = resultado.decision === 'MATCH' ? t('decisionMatch') : t('decisionIgnored')
  const pista = resultado.nombre ? resultado.similitudNombre.toFixed(2) : (resultado.ticket ?? t('none'))
  li.append(sello, document.createTextNode(` · ${resultado.transcript} · ${pista}`))
  log.prepend(li)
  while (log.children.length > 8) log.lastElementChild?.remove()
}

function logVacio(): void {
  const log = $('inspector-log')
  if (log.children.length) return
  const li = document.createElement('li')
  li.dataset.vacio = '1'
  li.textContent = t('logEmpty')
  log.append(li)
}

function abrirAlerta(resultado: Pick<ResultadoLlamado, 'destino' | 'ticket'>, perfil: PerfilPaciente, prueba = false): void {
  if (!$('alerta').hidden) return
  ultimoFoco = document.activeElement instanceof HTMLElement ? document.activeElement : null
  $('alerta-titulo').textContent = t(prueba ? 'testAlert' : 'alertKicker')
  const ticket = ticketLegible(perfil, resultado.ticket)
  const idioma = lang === 'es' ? 'es' : 'en'
  $('alerta-destino').textContent = destinoGrande(resultado.destino, idioma)
  $('alerta-ticket').textContent = ticket === '—' ? '' : t('ticketLabel') + ' ' + ticket
  $('alerta-facil').textContent = perfil.nombre
  dibujarNumerito('alerta-dibujo', 'correr', ticket)
  const dialogo = $('alerta')
  dialogo.classList.toggle('destello', !reducido)
  app.inert = true
  dialogo.hidden = false
  tAlerta = performance.now()
  $('btn-vi').focus()
  vibrar()
}

function cerrarAlerta(): void {
  const latencia = performance.now() - tAlerta
  $('alerta').hidden = true
  try { navigator.vibrate?.(0) } catch { /* sin actuador */ }
  app.inert = false
  anuncio.textContent = `${t('sawIn')} ${formatoMs(latencia)}`
  const extra = document.createElement('p')
  extra.textContent = anuncio.textContent
  $('match-detalle').append(extra)
  ultimoFoco?.focus()
}

async function publicar(frase: string, origen: 'simulado' | 'web-speech' | 'plugin', med: MedicionVad): Promise<void> {
  const perfil = leerPerfil()
  const resultado = extraerLlamado(frase, perfil)
  anotarSub(resultado, perfil)
  // El inspector sigue guardando solo el simulador. Los subtítulos muestran también la escucha en vivo.
  ultimoResultado = origen === 'simulado' ? resultado : null
  ultimaMed = med
  ultimoOrigenAsr = origen
  pintarVad(med, false)
  pintarAsr(ultimoResultado?.transcript ?? null, origen)
  pintarMatcher(ultimoResultado)
  $('priv-detalle').textContent = textoPrivacidad()
  if (origen === 'simulado') registrar(resultado)
  const estado = $('estado-pipeline')
  if (resultado.decision === 'MATCH') {
    ultimoEstado = 'announcedMatch'
    estado.textContent = t('announcedMatch')
    anuncio.textContent = t('announcedMatch')
    abrirAlerta(resultado, perfil)
  } else {
    ultimoEstado = 'quiet'
    estado.textContent = t('quiet')
    anuncio.textContent = t('announcedIgnore')
  }
}

async function correrSimulado(frase: string): Promise<void> {
  const limpia = frase.trim()
  if (!limpia || !perfilValido()) return
  detenerMic()
  const mio = ++generacion
  animacion?.cancelar()
  simulando = true
  pintarAsr(limpia, 'simulado')
  const canvas = $('canvas-onda') as HTMLCanvasElement
  const anim = animarSintetica(canvas, limpia, reducido, (db) => {
    if (mio !== generacion) return
    const meter = $('medidor') as HTMLMeterElement
    meter.value = db
    $('vad-lectura').textContent = `${Math.round(db)} dB · ${t('threshold')}: ${UMBRAL_DB} dB`
  })
  animacion = anim
  const med = await anim.terminado
  if (mio !== generacion) return
  simulando = false
  await publicar(limpia, 'simulado', med)
}

let escucha: Clave = 'off'
let sesion = 0

function mostrarEscucha(clave: Clave): void {
  escucha = clave
  const estado = $('escucha')
  estado.dataset.estado = clave
  estado.textContent = t(clave)
}

function perfilValido(): boolean {
  const { ticket, nombre } = leerPerfil()
  if (ticket ? parsearTicketEscrito(ticket).numero !== null : !!nombre) return true
  detenerMic('invalid')
  $('perfil-ticket').focus()
  return false
}

function cancelarSimulacion(): void {
  generacion++
  animacion?.cancelar()
  animacion = null
  simulando = false
}

function detenerMic(motivo: Clave = 'off'): void {
  sesion++
  asr?.detener()
  mic?.detener()
  mic = null
  asr = null
  const btn = $('btn-mic')
  btn.setAttribute('aria-pressed', 'false')
  btn.textContent = t('mic')
  mostrarEscucha(motivo)
  if (ultimoOrigenAsr !== 'simulado') {
    ultimoOrigenAsr = 'idle'
    ultimoResultado = null
    ultimaMed = null
    pintarAsr(null, 'idle')
    pintarMatcher(null)
    pintarVad(null)
  }
}

async function alternarMic(): Promise<void> {
  if (mic || escucha === 'pending') {
    detenerMic()
    return
  }
  if (!perfilValido()) return
  cancelarSimulacion()
  ultimoEstado = null
  $('estado-pipeline').textContent = ''
  ultimoResultado = null
  pintarMatcher(null)
  const id = ++sesion
  mostrarEscucha('pending')
  $('btn-mic').textContent = t('micStop')
  $('btn-mic').setAttribute('aria-pressed', 'true')
  try {
    picoMic = -90
    hablaMic = 0
    let ultimoFrame = performance.now()
    let hz = 48000
    const plugin = pluginLocal()
    const toma = plugin ? new TomaLocal(hz) : null
    const entrada = await abrirMic((marco) => {
      if (id !== sesion || simulando) return
      const ahora = performance.now()
      const dt = ahora - ultimoFrame
      ultimoFrame = ahora
      picoMic = marco.peakDb
      hablaMic = marco.speechMs
      dibujar($('canvas-onda') as HTMLCanvasElement, marco.samples)
      pintarVad({
        speechMs: Math.round(marco.speechMs),
        peakDb: Math.round(marco.peakDb),
        thresholdDb: UMBRAL_DB,
        duracionMs: Math.round(marco.speechMs),
      }, true, marco.db)
      if (!toma || !plugin) return
      const pcm = toma.push(marco.samples, marco.speaking, dt)
      if (!pcm || pcm.length < hz * 0.1) {
        if (pcm) vaciarPcm(pcm)
        return
      }
      void plugin.transcribir(pcm, hz).then((texto) => {
        vaciarPcm(pcm)
        if (id !== sesion || !texto.trim()) return
        const med: MedicionVad = {
          speechMs: Math.round(hablaMic),
          peakDb: Math.round(picoMic),
          thresholdDb: UMBRAL_DB,
          duracionMs: Math.round(hablaMic),
        }
        void publicar(texto, 'plugin', med)
      }, () => vaciarPcm(pcm))
    }, () => {
      if (id === sesion) detenerMic('failed')
    })
    if (id !== sesion) return entrada.detener()
    mic = entrada
    hz = entrada.hz
    toma?.ajustar(hz)
  } catch {
    if (id === sesion) detenerMic(navigator.mediaDevices ? 'micDenied' : 'micUnsupported')
    return
  }
  if (pluginLocal()) {
    mostrarEscucha('active')
    ultimoOrigenAsr = 'plugin'
    pintarAsr(null, 'plugin')
    return
  }
  if (!reconocimientoLocalDisponible()) {
    mostrarEscucha('asrVadOnly')
    ultimoOrigenAsr = 'solo-vad'
    pintarAsr(null, 'solo-vad')
    return
  }
  asr = iniciarReconocimiento(lang === 'es' ? 'es-AR' : 'en-US', (texto) => {
    const med: MedicionVad = {
      speechMs: Math.round(hablaMic),
      peakDb: Math.round(picoMic),
      thresholdDb: UMBRAL_DB,
      duracionMs: Math.round(hablaMic),
    }
    void publicar(texto, 'web-speech', med)
  }, () => detenerMic('failed'), mostrarEscucha)
  if (!asr && id === sesion) detenerMic('failed')
}

function seleccionarTab(indice: number, enfocar: boolean): void {
  const ia = indice === 0
  if (!ia) {
    cancelarSimulacion()
    detenerMic()
  }
  const tabIa = $('tab-ia')
  const tabQr = $('tab-qr')
  tabIa.setAttribute('aria-selected', String(ia))
  tabQr.setAttribute('aria-selected', String(!ia))
  tabIa.tabIndex = ia ? 0 : -1
  tabQr.tabIndex = ia ? 0 : -1
  $('panel-ia').hidden = !ia
  $('panel-qr').hidden = ia
  if (enfocar) (ia ? tabIa : tabQr).focus()
}

function tipos(): TipoDestino[] {
  return ['consultorio', 'box', 'ventanilla', 'piso', 'guardia']
}

function pintarCola(): void {
  const lista = $('qr-cola')
  lista.replaceChildren()
  for (const turno of sala.turnos) {
    lista.append(filaTurno(turno))
  }
}

function filaTurno(turno: TurnoSala): HTMLLIElement {
  const li = document.createElement('li')
  li.dataset.numero = String(turno.numero)
  const top = document.createElement('div')
  top.className = 'turno-top'
  const num = document.createElement('span')
  num.className = 'num'
  num.textContent = String(turno.numero)
  const nombre = document.createElement('strong')
  nombre.textContent = turno.nombre
  top.append(num, nombre)
  if (turno.visual) {
    const badge = document.createElement('span')
    badge.className = 'badge'
    badge.textContent = t('visualBadge')
    top.append(badge)
  }
  const estado = document.createElement('span')
  estado.textContent = turno.estado === 'esperando' ? t('statusWaiting') : turno.estado === 'llamado' ? t('statusCalled') : t('statusConfirmed')
  top.append(estado)
  li.append(top)
  if (turno.estado === 'confirmado' && turno.llamadoEn !== null && turno.confirmadoEn !== null) {
    const hecho = document.createElement('p')
    hecho.textContent = `${t('sawIn')} ${formatoMs(turno.confirmadoEn - turno.llamadoEn)}`
    li.append(hecho)
    return li
  }
  const fila = document.createElement('div')
  fila.className = 'fila-call'
  const etiqueta = document.createElement('label')
  const idSel = `dest-${turno.numero}`
  etiqueta.htmlFor = idSel
  etiqueta.textContent = t('destLabel')
  etiqueta.className = 'visualmente-oculto'
  const sel = document.createElement('select')
  sel.id = idSel
  for (const tipo of tipos()) {
    const op = document.createElement('option')
    op.value = tipo
    op.textContent = t(tipo)
    sel.append(op)
  }
  const numInput = document.createElement('input')
  numInput.type = 'number'
  numInput.min = '1'
  numInput.max = '99'
  numInput.value = '3'
  numInput.setAttribute('aria-label', t('destLabel'))
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.dataset.accion = 'llamar'
  btn.textContent = turno.estado === 'llamado' ? t('recall') : t('call')
  btn.disabled = sala.pausada
  fila.append(etiqueta, sel, numInput, btn)
  li.append(fila)
  return li
}

function pintarTelefono(): void {
  const turno = sala.turnos.find((x) => x.numero === sala.celular) ?? sala.turnos[0]
  const select = $('ver-turno') as HTMLSelectElement
  const previo = select.value
  select.replaceChildren()
  for (const item of sala.turnos) {
    const op = document.createElement('option')
    op.value = String(item.numero)
    op.textContent = `${item.numero} · ${item.nombre}`
    select.append(op)
  }
  select.value = String(turno?.numero ?? previo)
  $('tel-sala').textContent = t('roomName')
  $('tel-numero').textContent = turno ? String(turno.numero) : '—'
  $('tel-nombre').textContent = turno?.nombre ?? ''
  const pose = turno?.estado === 'llamado' ? 'correr' : turno?.estado === 'confirmado' ? 'saludar' : 'leer'
  dibujarNumerito('tel-dibujo', pose, turno ? String(turno.numero) : '')
  const estado = $('tel-estado')
  const facil = $('tel-facil')
  const boton = $('tel-vi')
  const bisel = $('bisel')
  facil.replaceChildren()
  if (!turno || turno.estado === 'esperando') {
    estado.textContent = sala.pausada ? t('pausedNote') : t('statusWaiting')
    boton.hidden = true
    bisel.classList.remove('destello')
  } else if (turno.estado === 'llamado') {
    estado.textContent = turno.destino ? destinoGrande(turno.destino, lang === 'es' ? 'es' : 'en') : t('statusCalled')
    boton.hidden = false
    bisel.classList.toggle('destello', !reducido)
    const alerta = generarAlerta({
      nombre: turno.nombre,
      ticket: String(turno.numero),
      destino: turno.destino,
    })
    const lineas = lang === 'es' ? alerta.claro : alerta.en
    for (const linea of lineas) {
      const p = document.createElement('p')
      p.textContent = linea
      facil.append(p)
    }
  } else {
    estado.textContent = t('statusConfirmed')
    boton.hidden = true
    bisel.classList.remove('destello')
    if (turno.llamadoEn !== null && turno.confirmadoEn !== null) {
      const p = document.createElement('p')
      p.textContent = `${t('sawIn')} ${formatoMs(turno.confirmadoEn - turno.llamadoEn)}`
      facil.append(p)
    }
  }
  const clave = turno ? `${turno.numero}:${turno.estado}:${turno.llamadoEn}` : ''
  if (clave !== avisoTel) {
    avisoTel = clave
    const vivo = $('tel-vivo')
    if (turno?.estado === 'llamado') {
      vivo.textContent = `${t('statusCalled')}. ${estado.textContent}`
      vibrar()
    } else if (turno?.estado === 'confirmado') {
      vivo.textContent = t('statusConfirmed')
    } else {
      vivo.textContent = ''
    }
  }
}

function pintarMetricas(): void {
  const m = metricasSala(sala)
  $('m-llamados').textContent = String(m.llamados)
  $('m-confirmados').textContent = String(m.confirmados)
  $('m-latencia').textContent = m.latenciaMediaMs === null ? t('emptyLatency') : formatoMs(m.latenciaMediaMs)
  $('m-evitadas').textContent = String(m.perdidasEvitadas)
}

function pintarSala(): void {
  const pausa = $('btn-pausa')
  pausa.textContent = sala.pausada ? t('resume') : t('pause')
  $('qr-estado').textContent = sala.pausada ? t('pausedNote') : t('roomOpen')
  pintarCola()
  pintarTelefono()
  pintarMetricas()
}

function vistaSala(vista: 'recepcion' | 'paciente', enfocar = false): void {
  $('split').dataset.vista = vista
  const recepcion = vista === 'recepcion'
  const tabRecepcion = $('subtab-recepcion')
  const tabPaciente = $('subtab-paciente')
  tabRecepcion.setAttribute('aria-selected', String(recepcion))
  tabPaciente.setAttribute('aria-selected', String(!recepcion))
  tabRecepcion.tabIndex = recepcion ? 0 : -1
  tabPaciente.tabIndex = recepcion ? -1 : 0
  if (enfocar) (recepcion ? tabRecepcion : tabPaciente).focus()
}

function arranque(): void {
  pintarVad(null)
  pintarAsr(null, 'idle')
  pintarMatcher(null)
  $('priv-detalle').textContent = textoPrivacidad()
  logVacio()
  aplicarIdioma()
  const silencio = new Float32Array(64)
  dibujar($('canvas-onda') as HTMLCanvasElement, silencio)

  $('lang-es').addEventListener('click', () => { detenerMic(); lang = 'es'; aplicarIdioma() })
  $('lang-en').addEventListener('click', () => { detenerMic(); lang = 'en'; aplicarIdioma() })
  $('tab-ia').addEventListener('click', () => seleccionarTab(0, false))
  $('tab-qr').addEventListener('click', () => seleccionarTab(1, false))
  $('tab-ia').parentElement?.addEventListener('keydown', (ev) => {
    const e = ev as KeyboardEvent
    const actual = $('tab-ia').getAttribute('aria-selected') === 'true' ? 0 : 1
    const sig = indicePorTecla(actual, 2, e.key)
    if (sig === null) return
    e.preventDefault()
    seleccionarTab(sig, true)
  })
  $('btn-exacta').addEventListener('click', () => { void correrSimulado(FRASES_DEMO.exacta) })
  $('btn-ruidosa').addEventListener('click', () => { void correrSimulado(FRASES_DEMO.ruidosa) })
  $('btn-ajena').addEventListener('click', () => { void correrSimulado(FRASES_DEMO.ajena) })
  $('form-frase').addEventListener('submit', (ev) => {
    ev.preventDefault()
    void correrSimulado(($('frase-custom') as HTMLInputElement).value)
  })
  $('preview').addEventListener('click', () => {
    if (!perfilValido()) return
    cancelarSimulacion()
    detenerMic()
    abrirAlerta({ ticket: null, destino: { tipo: 'box', numero: 2, crudo: 'Box 2' } }, leerPerfil(), true)
  })
  for (const campo of ['perfil-ticket', 'perfil-nombre']) {
    $(campo).addEventListener('input', () => {
      cancelarSimulacion()
      detenerMic()
      ultimoEstado = null
      $('estado-pipeline').textContent = ''
    })
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    cancelarSimulacion()
    if (mic || escucha === 'pending') detenerMic('background')
  })
  pintarSubtitulos(true)
  $('sub-menor').addEventListener('click', () => {
    subs = conEscala(subs, -1)
    pintarSubtitulos(false)
  })
  $('sub-mayor').addEventListener('click', () => {
    subs = conEscala(subs, 1)
    pintarSubtitulos(false)
  })
  $('sub-pausa').addEventListener('click', () => {
    subs = conPausa(subs, !subs.pausa)
    pintarSubtitulos(false)
    anuncio.textContent = subs.pausa ? t('capPause') : t('capResume')
  })
  $('sub-borrar').addEventListener('click', () => {
    subs = sinLineas(subs)
    pintarSubtitulos(true)
    anuncio.textContent = t('capCleared')
    $('subtitulos').focus()
  })
  $('btn-mic').addEventListener('click', () => { void alternarMic() })
  $('btn-vi').addEventListener('click', () => cerrarAlerta())
  $('alerta').addEventListener('keydown', (ev) => {
    const e = ev as KeyboardEvent
    if (e.key === 'Escape') {
      e.preventDefault()
      cerrarAlerta()
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      $('btn-vi').focus()
    }
  })
  $('btn-pausa').addEventListener('click', () => {
    sala = fijarPausa(sala, !sala.pausada)
    pintarSala()
    anuncio.textContent = sala.pausada ? t('pausedNote') : t('roomOpen')
  })
  $('form-turno').addEventListener('submit', (ev) => {
    ev.preventDefault()
    const alias = ($('qr-alias') as HTMLInputElement).value
    const visual = ($('qr-visual') as HTMLInputElement).checked
    const nombre = alias.trim() || `${t('patientFallback')} ${sala.siguiente}`
    sala = entregarTurno(sala, nombre, visual)
    ;($('qr-alias') as HTMLInputElement).value = ''
    vistaSala('paciente')
    pintarSala()
  })
  $('qr-cola').addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest('button')
    if (!btn || btn.dataset.accion !== 'llamar') return
    const li = btn.closest('li')
    if (!li?.dataset.numero) return
    const numero = Number(li.dataset.numero)
    const sel = li.querySelector('select')
    const campo = li.querySelector('input[type="number"]') as HTMLInputElement | null
    const tipo = (sel?.value ?? 'consultorio') as TipoDestino
    const crudoNum = campo?.value ?? ''
    const n = Number(crudoNum)
    const destino = {
      tipo,
      numero: crudoNum !== '' && Number.isFinite(n) ? n : null,
      crudo: `${tipo} ${crudoNum}`.trim(),
    }
    const efecto = llamarTurno(sala, numero, destino, Date.now())
    if (!efecto.ok) {
      anuncio.textContent = t('pausedNote')
      return
    }
    sala = efecto.estado
    vistaSala('paciente')
    pintarSala()
  })
  $('ver-turno').addEventListener('change', () => {
    sala = verCelular(sala, Number(($('ver-turno') as HTMLSelectElement).value))
    pintarSala()
  })
  $('tel-vi').addEventListener('click', () => {
    const efecto = confirmarTurno(sala, sala.celular, Date.now())
    sala = efecto.estado
    pintarSala()
    if (efecto.latenciaMs !== null) anuncio.textContent = `${t('sawIn')} ${formatoMs(efecto.latenciaMs)}`
  })
  $('subtab-recepcion').addEventListener('click', () => vistaSala('recepcion'))
  $('subtab-paciente').addEventListener('click', () => vistaSala('paciente'))
  window.addEventListener('pagehide', () => {
    if (mic || escucha === 'pending') detenerMic('background')
  })
}

arranque()
