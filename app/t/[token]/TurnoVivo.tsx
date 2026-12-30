'use client'
import { useCallback, useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react'
import { vincularAvisos } from '@/lib/avisos'
import { vigilarTurno, LIMITE_CONSULTA_MS, type ConexionTurno } from '@/lib/conexion-turno'
import type { TurnoPublico } from '@/lib/types'
import { Logotipo, Numerito } from '@/app/Numerito'
import type { Pose } from '@/lib/numerito'
import PruebaAviso from './PruebaAviso'

// Vibración larga y corta, repetida: se siente aunque el celular esté en el bolsillo.
const PATRON_VIBRACION = [700, 250, 700, 250, 1200]

function base64UrlABytes(base64: string) {
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4)
  const b = atob((base64 + relleno).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

type EstadoAvisos = 'sin-activar' | 'activos' | 'solo-pantalla' | 'iphone-instalar' | 'denegados'

export default function TurnoVivo({ token, inicial, clavePush }: { token: string; inicial: TurnoPublico; clavePush: string | null }) {
  const [turno, setTurno] = useState(inicial)
  const [conexion, setConexion] = useState<ConexionTurno>({ estado: 'verificando', ultimaLectura: null })
  const monitor = useRef<ReturnType<typeof vigilarTurno> | null>(null)
  const [avisos, setAvisos] = useState<EstadoAvisos>('sin-activar')
  const [sonido, setSonido] = useState(false)
  const [parpadeo, setParpadeo] = useState(true)
  const [reducido, setReducido] = useState(false)
  const [alertaAbierta, setAlertaAbierta] = useState(inicial.estado === 'llamado' && !inicial.confirmado_at && !inicial.vencido)
  const [errorConfirmacion, setErrorConfirmacion] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const ultimaVinculacion = useRef(0)
  const llamadosVistos = useRef(inicial.llamados)
  const audio = useRef<AudioContext | null>(null)
  const repetir = useRef<ReturnType<typeof setInterval> | null>(null)
  const wakeLock = useRef<{ release(): Promise<void> } | null>(null)
  const botonVoy = useRef<HTMLButtonElement>(null)
  const dialogoRef = useRef<HTMLDivElement>(null)

  // ---------- Aviso: vibración, sonido y título que titila, hasta que la persona confirme ----------
  const pitido = useCallback(() => {
    const ctx = audio.current
    if (!ctx) return
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = 880
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.35)
      g.gain.exponentialRampToValueAtTime(0.6, ctx.currentTime + i * 0.35 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.35 + 0.25)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + i * 0.35)
      o.stop(ctx.currentTime + i * 0.35 + 0.3)
    }
  }, [])

  const detenerAviso = useCallback(() => {
    if (repetir.current) clearInterval(repetir.current)
    repetir.current = null
    navigator.vibrate?.(0)
    document.title = 'Mi número · Te llaman'
  }, [])

  const dispararAviso = useCallback((box: string | null) => {
    detenerAviso()
    setAlertaAbierta(true)
    let alterna = false
    const pulso = () => {
      navigator.vibrate?.(PATRON_VIBRACION)
      if (sonido) pitido()
      alterna = !alterna
      document.title = alterna ? '🔔 ¡TE LLAMAN!' : `Andá a ${box ?? 'atención'}`
    }
    pulso()
    repetir.current = setInterval(pulso, 3500)
  }, [detenerAviso, pitido, sonido])

  useEffect(() => () => detenerAviso(), [detenerAviso])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const aplicar = () => {
      setReducido(mq.matches)
      if (mq.matches) setParpadeo(false)
    }
    aplicar()
    mq.addEventListener('change', aplicar)
    return () => mq.removeEventListener('change', aplicar)
  }, [])

  useEffect(() => {
    if (!alertaAbierta) return
    const dialogo = dialogoRef.current
    if (!dialogo) return
    const inertidos: HTMLElement[] = []
    const caminar = (padre: Element) => {
      for (const hijo of padre.children) {
        if (!(hijo instanceof HTMLElement)) continue
        if (hijo === dialogo) continue
        if (hijo.contains(dialogo)) caminar(hijo)
        else if (!hijo.inert) {
          hijo.inert = true
          inertidos.push(hijo)
        }
      }
    }
    caminar(document.body)
    botonVoy.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setParpadeo(false)
        return
      }
      if (e.key !== 'Tab') return
      const focos = [...dialogo.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')]
      if (!focos.length) return
      const primero = focos[0]!
      const ultimo = focos[focos.length - 1]!
      const activo = document.activeElement
      if (e.shiftKey && (activo === primero || !dialogo.contains(activo))) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && (activo === ultimo || !dialogo.contains(activo))) {
        e.preventDefault()
        primero.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      for (const el of inertidos) el.inert = false
    }
  }, [alertaAbierta])

  // Cambiar el sonido no debe reiniciar el monitor ni perder la última lectura.
  const aplicarTurno = useEffectEvent((nuevo: TurnoPublico) => {
    setTurno(nuevo)
    const nuevoIntento = nuevo.llamados > llamadosVistos.current
    llamadosVistos.current = nuevo.llamados
    if (nuevo.vencido || nuevo.estado !== 'llamado' || nuevo.confirmado_at) {
      detenerAviso()
      setAlertaAbierta(false)
      setErrorConfirmacion('')
    } else if (nuevoIntento) {
      setErrorConfirmacion('')
      dispararAviso(nuevo.box)
    }
  })

  useEffect(() => {
    if (inicial.vencido) return
    const control = vigilarTurno(inicial, async (signal) => {
      const r = await fetch(`/api/turno/${token}`, { cache: 'no-store', signal })
      if (!r.ok) throw new Error(String(r.status))
      return r.json()
    }, aplicarTurno, setConexion)
    monitor.current = control
    const consultar = () => { void control.actualizar() }
    const alVolver = () => { if (document.visibilityState === 'visible') consultar() }
    const delSW = (e: MessageEvent) => { if (e.data?.tipo === 'te-llaman') consultar() }
    window.addEventListener('offline', control.corte)
    window.addEventListener('online', consultar)
    window.addEventListener('pageshow', alVolver)
    document.addEventListener('visibilitychange', alVolver)
    navigator.serviceWorker?.addEventListener('message', delSW)
    if (!navigator.onLine) control.corte()
    else consultar()
    return () => {
      control.detener()
      monitor.current = null
      window.removeEventListener('offline', control.corte)
      window.removeEventListener('online', consultar)
      window.removeEventListener('pageshow', alVolver)
      document.removeEventListener('visibilitychange', alVolver)
      navigator.serviceWorker?.removeEventListener('message', delSW)
    }
  }, [inicial, token])

  // Si al abrir ya estaba llamado y sin confirmar, avisamos de entrada.
  useEffect(() => { if (!inicial.vencido && inicial.estado === 'llamado' && !inicial.confirmado_at) dispararAviso(inicial.box) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Pantalla encendida mientras espera (si el navegador lo permite) ----------
  useEffect(() => {
    const pedir = async () => {
      try {
        const wl = (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock
        if (wl && document.visibilityState === 'visible' && !turno.vencido && (turno.estado === 'esperando' || turno.estado === 'llamado')) wakeLock.current = await wl.request('screen')
      } catch { /* sin permiso: no pasa nada */ }
    }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => { document.removeEventListener('visibilitychange', pedir); wakeLock.current?.release().catch(() => {}) }
  }, [turno.estado, turno.vencido])

  const vincular = useCallback(async (crear: boolean) => {
    const pedido = ++ultimaVinculacion.current
    if (!clavePush || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setAvisos('solo-pantalla')
      return
    }
    const resultado = await vincularAvisos(async () => {
      if (crear) await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      const reg = crear ? await navigator.serviceWorker.ready : await navigator.serviceWorker.getRegistration('/')
      if (!reg) return null
      const sub = await reg.pushManager.getSubscription()
      if (!crear || (sub && (sub.expirationTime === null || sub.expirationTime > Date.now()))) return sub
      if (sub) await sub.unsubscribe()
      return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlABytes(clavePush) })
    }, async (sub) => {
      if (pedido !== ultimaVinculacion.current) return false
      const r = await fetch(`/api/turno/${token}`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ accion: 'push', sub }),
      })
      return r.ok && (await r.json()).ok === true
    })
    if (pedido === ultimaVinculacion.current) setAvisos(resultado)
  }, [clavePush, token])

  useEffect(() => {
    const esIphone = /iPhone|iPad|iPod/.test(navigator.userAgent)
    const instalada = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone
    setAvisos('sin-activar')
    if (!clavePush) setAvisos('solo-pantalla')
    else if (esIphone && !instalada) setAvisos('iphone-instalar')
    else if (typeof Notification === 'undefined') setAvisos('solo-pantalla')
    else if (Notification.permission === 'granted') void vincular(false)
    else if (Notification.permission === 'denied') setAvisos('denegados')
    return () => { ultimaVinculacion.current++ }
  }, [clavePush, vincular])

  async function activarSonido() {
    try {
      audio.current ??= new AudioContext()
      await audio.current.resume()
      setSonido(true)
      pitido()
    } catch { setSonido(false) }
  }

  async function activarAvisos() {
    navigator.vibrate?.(200)
    try {
      if (typeof Notification === 'undefined') { setAvisos('solo-pantalla'); return }
      if (await Notification.requestPermission() !== 'granted') { setAvisos('denegados'); return }
      await vincular(true)
    } catch { setAvisos('solo-pantalla') }
  }

  async function voy() {
    if (confirmando) return
    const intento = turno.llamados
    const pedido = new AbortController()
    const limite = setTimeout(() => pedido.abort(), LIMITE_CONSULTA_MS)
    setConfirmando(true)
    setErrorConfirmacion('')
    try {
      const r = await fetch(`/api/turno/${token}`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ accion: 'confirmar', intento }), signal: pedido.signal,
      })
      if (!r.ok || !(await r.json()).ok) throw new Error()
      if (llamadosVistos.current === intento) {
        detenerAviso()
        setAlertaAbierta(false)
      }
    } catch {
      if (llamadosVistos.current === intento) setErrorConfirmacion('No pudimos confirmar. Revisá el destino y volvé a intentar.')
    } finally {
      clearTimeout(limite)
      setConfirmando(false)
      void monitor.current?.actualizar()
    }
  }

  async function cancelar() {
    if (!window.confirm('¿Seguro que te vas? Vas a perder tu número.')) return
    await fetch(`/api/turno/${token}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accion: 'cancelar' }) }).catch(() => {})
    void monitor.current?.actualizar()
  }

  if (turno.vencido) {
    return (
      <div className="contenedor angosto">
        <h1>Este número es de otro día</h1>
        <p>Volvé a escanear el QR de la sala para sacar un número de hoy.</p>
        <p><a className="boton" href={`/s/${turno.sede.slug}`}>Sacar un número de hoy</a></p>
      </div>
    )
  }

  const demorado = conexion.estado === 'demorado'
  // La palabra más larga del destino define el tamaño: "Consultorio 12" no se corta al medio.
  const letras = Math.max(5, ...(turno.box ?? '').split(/\s+/).map((palabra) => palabra.length))
  const activo = turno.estado === 'esperando' || turno.estado === 'llamado'
  const hora = conexion.ultimaLectura === null ? null : new Date(conexion.ultimaLectura)
  const estadoConexion = (
    <div className={demorado ? 'aviso error conexion' : 'conexion'}>
      <strong role="status">{demorado ? 'No podemos actualizar tu turno. Mirá la pantalla de la sala o consultá en recepción.'
        : hora ? 'Turno actualizado.' : 'Verificando tu turno…'}</strong>
      {hora && <div>Última actualización a las <time dateTime={hora.toISOString()}>{hora.toLocaleTimeString('es-AR', { hour12: false })}</time>.</div>}
      {demorado && <>
        <div>Seguimos intentando.</div>
        <button type="button" className="boton secundario" onClick={() => void monitor.current?.actualizar()}>Reintentar ahora</button>
      </>}
    </div>
  )

  // ---------- Vista ----------
  const textoEstado = {
    esperando: turno.delante === 0 ? 'Sos la próxima persona.' : turno.delante === 1 ? 'Tenés 1 persona adelante.' : `Tenés ${turno.delante} personas adelante.`,
    llamado: `Te llamaron: andá a ${turno.box}.`,
    atendido: 'Listo, ya te atendieron. ¡Que te vaya bien!',
    ausente: 'Te llamaron y no te encontraron. Acercate al mostrador.',
    cancelado: 'Cancelaste este número.',
  }[turno.estado]

  const pose = { esperando: 'leer', llamado: 'correr', atendido: 'saludar', ausente: 'serio', cancelado: 'serio' }[turno.estado] as Pose

  return (
    <div className="contenedor angosto ticket">
      {alertaAbierta && turno.estado === 'llamado' && (
        <div ref={dialogoRef} className={`llamado-pantalla ${parpadeo ? 'parpadea' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="t-llamado" aria-describedby="t-box">
          <p className="titulo" id="t-llamado"><span className="visualmente-oculto">¡Te llaman!</span><Logotipo aviso /></p>
          <Numerito pose="correr" texto={String(turno.numero)} />
          <p className="anda">{demorado ? 'Último destino informado' : 'Andá a'}</p>
          <p className="box" id="t-box" aria-live="assertive" aria-atomic="true" style={{ '--letras': letras } as CSSProperties}>{turno.box}</p>
          <p className="turno-llamado">Turno {turno.numero}{turno.llamados > 1 ? ` · te llamaron ${turno.llamados} veces` : ''}</p>
          {estadoConexion}
          <button ref={botonVoy} className="boton grande" type="button" aria-disabled={confirmando} onClick={voy} aria-label={`Voy en camino a ${turno.box || 'el mostrador'}, turno ${turno.numero}`}>{confirmando ? 'Confirmando…' : 'Voy en camino'}</button>
          {errorConfirmacion && <p role="alert">{errorConfirmacion}</p>}
          {!reducido && <p className="parpadeo"><button className="boton secundario" type="button" onClick={() => setParpadeo((p) => !p)} aria-pressed={parpadeo}>
            {parpadeo ? 'Dejar de parpadear' : 'Volver a parpadear'}
          </button></p>}
        </div>
      )}

      <p className="sala">{turno.sede.nombre}</p>
      <h1 className="visualmente-oculto">Tu número es {turno.numero}</h1>
      <p className="tu-numero" aria-hidden="true">Tu número</p>
      <Numerito pose={pose} texto={String(turno.numero)} />
      <p className="estado-espera" role="status" aria-live="polite">{demorado && activo ? 'Último dato disponible. ' : ''}{demorado && turno.estado === 'llamado' ? `Te llamaron a ${turno.box}.` : textoEstado}</p>

      {turno.estado === 'llamado' && !alertaAbierta && (
        <p className="aviso" style={{ fontSize: '1.3rem' }}>
          {turno.confirmado_at ? <>✔ Avisaste que vas a <strong>{turno.box}</strong>.</> : <button className="boton grande" type="button" disabled={confirmando} onClick={voy}>Voy en camino a {turno.box}</button>}
        </p>
      )}
      {activo && !alertaAbierta && estadoConexion}

      {activo && (
        <div className="tarjeta" style={{ textAlign: 'left' }}>
          {avisos === 'activos' ? (
            <p><strong>✔ Avisos vinculados a este turno.</strong> Esto confirma el registro. La entrega depende de tu celular y de la red.</p>
          ) : avisos === 'iphone-instalar' ? (
            <>
              <p><strong>En iPhone, para que te llegue el aviso con la pantalla bloqueada:</strong> tocá <em>Compartir</em> (el cuadrado con la flecha) y después <em>Agregar a pantalla de inicio</em>. Guardá el enlace de tu turno. Abrí la app desde el ícono y verificá que aparezca tu número.</p>
              <p>También podés dejar esta página abierta con la pantalla encendida para ver el aviso.</p>

            </>
          ) : avisos === 'denegados' ? (
            <p>No diste permiso para notificaciones. Dejá esta página abierta: cuando te llamen, la pantalla destella{('vibrate' in navigator) ? ' y el celular vibra' : ''}.</p>
          ) : avisos === 'solo-pantalla' ? (
            <>
              <p>Solo podemos avisarte en esta página. Mantenela abierta con la pantalla encendida.</p>
              {clavePush && <button className="boton secundario" type="button" onClick={activarAvisos}>Reintentar avisos</button>}
            </>
          ) : (
            <>
              <p><strong>Para enterarte aunque bloquees el celular,</strong> activá los avisos. La vibración depende de tu celular.</p>
              <button className="boton grande" type="button" onClick={activarAvisos}>Activar avisos</button>
            </>
          )}
          {avisos === 'activos' && turno.estado === 'esperando' && (
            <PruebaAviso token={token} reactivar={activarAvisos} />
          )}
          <button type="button" className="boton secundario" aria-pressed={sonido}
            onClick={() => sonido ? setSonido(false) : void activarSonido()}>
            {sonido ? 'Apagar sonido' : 'Probar y activar sonido'}
          </button>
        </div>
      )}

      {turno.estado === 'esperando' && (
        <p><button className="boton peligro texto" type="button" onClick={cancelar}>Me voy: cancelar mi número</button></p>
      )}
      <p className="ayuda">Guardá este enlace: es tu número. Si cerrás la página, volvé a escanear el QR de la sala.</p>
    </div>
  )
}
