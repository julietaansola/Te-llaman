'use client'

import { useEffect, useRef, useState } from 'react'
import { ESPERA_PRUEBA_S, PLAZO_RECEPCION_S } from '@/lib/prueba-aviso'

const textos = {
  lista: 'Podés probar el aviso sin cambiar tu lugar en la fila.',
  enviando: 'Solicitando una notificación de prueba…',
  aceptada: 'El servicio aceptó el envío. Esperando que llegue a este dispositivo…',
  recibida: 'Este dispositivo recibió la prueba. ¿Viste la notificación de Te llaman?',
  vista: 'Confirmaste que viste la prueba. Los próximos avisos también dependen de tu conexión y de los ajustes del celular.',
  invisible: 'El dispositivo recibió la prueba, pero no la viste. Revisá las notificaciones y el modo de concentración.',
  demora: 'No pudimos comprobar la recepción. Mantené abierta la página y consultá la pantalla de la sala.',
  permiso: 'No hay permiso para notificaciones. Activá el permiso en los ajustes del navegador para volver a probar.',
  vincular: 'La vinculación de este dispositivo cambió. Volvé a activar los avisos.',
  vencida: 'La suscripción venció. Renovala para recibir avisos en este dispositivo.',
  limite: 'Ya se pidió una prueba hace poco. Esperá un minuto antes de volver a probar.',
  error: 'No pudimos verificar el envío. Revisá tu conexión y mantené abierta esta página.',
}

type Estado = keyof typeof textos

export default function PruebaAviso({ token, reactivar }: { token: string; reactivar: () => Promise<void> }) {
  const [estado, setEstado] = useState<Estado>('lista')
  const [esperar, setEsperar] = useState(false)
  const actual = useRef<string | null>(null)
  const endpointVencido = useRef<string | null>(null)
  const pedido = useRef<AbortController | null>(null)
  const limite = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pausa = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    function recibir(e: MessageEvent) {
      if (e.data?.tipo !== 'prueba-recibida' || !actual.current || e.data.pruebaId !== actual.current) return
      // Puede llegar antes que el HTTP 202. Ese 202 no debe retroceder el estado.
      actual.current = null
      clearTimeout(limite.current)
      pedido.current?.abort()
      setEstado('recibida')
    }
    navigator.serviceWorker?.addEventListener('message', recibir)
    return () => {
      actual.current = null
      pedido.current?.abort()
      clearTimeout(limite.current)
      clearTimeout(pausa.current)
      navigator.serviceWorker?.removeEventListener('message', recibir)
    }
  }, [])

  async function probar() {
    if (esperar || estado === 'enviando' || estado === 'aceptada') return
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      setEstado('permiso')
      return
    }
    const id = crypto.randomUUID()
    actual.current = id
    const control = new AbortController()
    pedido.current = control
    setEstado('enviando')
    limite.current = setTimeout(() => {
      if (actual.current !== id) return
      control.abort()
      setEstado('demora')
    }, PLAZO_RECEPCION_S * 1000)
    try {
      const reg = await navigator.serviceWorker.getRegistration('/')
      const sub = await reg?.pushManager.getSubscription()
      if (control.signal.aborted || actual.current !== id) return
      if (!sub || (sub.expirationTime !== null && sub.expirationTime <= Date.now())) {
        clearTimeout(limite.current)
        setEstado('vincular')
        return
      }
      setEsperar(true)
      pausa.current = setTimeout(() => setEsperar(false), ESPERA_PRUEBA_S * 1000)
      const r = await fetch(`/api/turno/${token}`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ accion: 'prueba', pruebaId: id, endpoint: sub.endpoint }),
        signal: control.signal,
      })
      const datos = await r.json()
      if (control.signal.aborted || actual.current !== id) return
      if (r.status === 202 && datos.aceptada === true && datos.pruebaId === id) {
        setEstado('aceptada')
        return
      }
      clearTimeout(limite.current)
      if (r.status === 429) setEstado('limite')
      else if (r.status === 410) {
        endpointVencido.current = sub.endpoint
        setEstado('vencida')
      }
      else if (datos.error === 'vinculacion_cambio') setEstado('vincular')
      else setEstado('error')
    } catch {
      if (!control.signal.aborted && actual.current === id) {
        clearTimeout(limite.current)
        setEstado('error')
      }
    }
  }

  async function renovar() {
    try {
      if (estado === 'vencida') {
        const reg = await navigator.serviceWorker.getRegistration('/')
        const sub = await reg?.pushManager.getSubscription()
        if (sub && sub.endpoint === endpointVencido.current) await sub.unsubscribe()
      }
      await reactivar()
      setEstado('lista')
    } catch { setEstado('error') }
  }

  const pendiente = estado === 'enviando' || estado === 'aceptada'
  return (
    <section className="aviso" aria-label="Prueba de notificaciones">
      <p role="status">{textos[estado]}</p>
      {estado === 'recibida' ? (
        <>
          <button type="button" className="boton" onClick={() => setEstado('vista')}>Sí, vi la prueba</button>{' '}
          <button type="button" className="boton secundario" onClick={() => setEstado('invisible')}>No la vi</button>
        </>
      ) : estado === 'vincular' || estado === 'vencida' ? (
        <button type="button" className="boton" onClick={renovar}>Volver a activar avisos</button>
      ) : (
        <button type="button" className="boton secundario" disabled={esperar || pendiente} onClick={probar}>
          {estado === 'lista' ? 'Probar notificación' : 'Volver a probar'}
        </button>
      )}
      <p className="ayuda">Una prueba por minuto. Dejá esta página abierta para comprobar la recepción.</p>
    </section>
  )
}
