'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { calcularMetricas, duracionLegible, ordenarCola } from '@/lib/reglas'
import type { TurnoPanel } from '@/lib/types'

type Accion = 'llamar' | 'atendido' | 'ausente' | 'volver'
const CADA_MS = 4000

function hace(iso: string | null, ahora: number) {
  if (!iso) return ''
  return duracionLegible((ahora - new Date(iso).getTime()) / 1000)
}

export default function Cola({ sedeId, inicial }: { sedeId: string; inicial: TurnoPanel[] }) {
  const [turnos, setTurnos] = useState(inicial)
  const [box, setBox] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [ahora, setAhora] = useState(() => Date.now())
  const vistos = useRef(new Set(inicial.map((t) => t.id)))

  useEffect(() => { setBox(localStorage.getItem('te-llaman:box') ?? '') }, [])
  useEffect(() => { if (box) localStorage.setItem('te-llaman:box', box) }, [box])

  const refrescar = useCallback(async () => {
    try {
      const r = await fetch(`/api/panel/${sedeId}`, { cache: 'no-store' })
      if (r.status === 401) { location.href = '/ingresar'; return }
      if (!r.ok) throw new Error(String(r.status))
      const { turnos: nuevos } = (await r.json()) as { turnos: TurnoPanel[] }
      const recien = nuevos.filter((t) => !vistos.current.has(t.id))
      recien.forEach((t) => vistos.current.add(t.id))
      if (recien.length) setMensaje(recien.length === 1 ? `Llegó una persona nueva: turno ${recien[0].numero}.` : `Llegaron ${recien.length} personas nuevas.`)
      setTurnos(nuevos)
      setError('')
    } catch {
      setError('Sin conexión con el servidor. Reintentando…')
    }
    setAhora(Date.now())
  }, [sedeId])

  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') refrescar() }, CADA_MS)
    return () => clearInterval(id)
  }, [refrescar])

  async function hacer(turno: TurnoPanel, accion: Accion) {
    if (accion === 'llamar' && !box.trim()) {
      setError('Escribí primero a dónde tiene que ir la persona (por ejemplo “Box 3”).')
      document.getElementById('box')?.focus()
      return
    }
    setOcupado(turno.id)
    setError('')
    try {
      const r = await fetch(`/api/panel/${sedeId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ turnoId: turno.id, accion, box: box.trim() }),
      })
      const res = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(res.error || String(r.status))
      const textos: Record<Accion, string> = {
        llamar: `Llamaste al turno ${turno.numero} a ${box.trim()}.${res.push === 'enviado' ? ' Le llegó el aviso al celular.' : ''}`,
        atendido: `Turno ${turno.numero} marcado como atendido.`,
        ausente: `Turno ${turno.numero} marcado como “no se presentó”.`,
        volver: `Turno ${turno.numero} volvió a la cola.`,
      }
      setMensaje(textos[accion])
      await refrescar()
    } catch (e) {
      setError(`No se pudo completar la acción (${(e as Error).message}). Probá de nuevo.`)
    } finally {
      setOcupado(null)
    }
  }

  const ordenados = useMemo(() => ordenarCola(turnos), [turnos])
  const m = useMemo(() => calcularMetricas(turnos), [turnos])
  const siguiente = ordenados.find((t) => t.estado === 'esperando')
  const activos = ordenados.filter((t) => t.estado === 'esperando' || t.estado === 'llamado')
  const cerrados = ordenados.filter((t) => t.estado !== 'esperando' && t.estado !== 'llamado')

  return (
    <>
      <div className="tarjeta">
        <label htmlFor="box">¿A dónde tiene que ir la persona que llamás?
          <span className="ayuda">Se guarda en esta computadora. Ejemplos: Box 3, Consultorio 2, Caja 1.</span>
        </label>
        <input id="box" type="text" value={box} maxLength={30} onChange={(e) => setBox(e.target.value)} autoComplete="off" />
        <p>
          <button className="boton grande" type="button" disabled={!siguiente || ocupado !== null}
            onClick={() => siguiente && hacer(siguiente, 'llamar')}>
            {siguiente ? `Llamar al siguiente: turno ${siguiente.numero}` : 'No hay nadie esperando'}
          </button>
        </p>
      </div>

      <div aria-live="polite" role="status" className="visualmente-oculto">{mensaje}</div>
      {mensaje && <p className="aviso ok" aria-hidden="true">{mensaje}</p>}
      <div role="alert">{error && <p className="aviso error">{error}</p>}</div>

      <h2>En la sala ({activos.length})</h2>
      {activos.length === 0 ? <p>Nadie esperando por ahora. Cuando alguien escanee el QR, aparece acá solo.</p> : (
        <ul className="cola">
          {activos.map((t) => (
            <li key={t.id} className={`turno ${t.estado}`}>
              <span className="num" aria-label={`Turno ${t.numero}`}>{t.numero}</span>
              <div>
                {t.alias && <strong>{t.alias} </strong>}
                {t.aviso_visual && <span className="etiqueta visual">Necesita aviso visual</span>}{' '}
                {t.estado === 'llamado' ? (
                  <>
                    <span className="etiqueta estado-llamado">Llamado a {t.box}{t.llamados > 1 ? ` (${t.llamados} veces)` : ''}</span>
                    <div className="ayuda">
                      {t.confirmado_at ? `✔ Vio el aviso: tardó ${duracionLegible((new Date(t.confirmado_at).getTime() - new Date(t.llamado_at!).getTime()) / 1000)}.` : `Esperando que confirme… (hace ${hace(t.llamado_at, ahora)})`}
                    </div>
                  </>
                ) : (
                  <div className="ayuda">Esperando hace {hace(t.creado_at, ahora)}</div>
                )}
              </div>
              <div className="acciones">
                {t.estado === 'esperando' ? (
                  <button className="boton" type="button" disabled={ocupado !== null} onClick={() => hacer(t, 'llamar')}>
                    Llamar{box.trim() ? ` a ${box.trim()}` : ''}<span className="visualmente-oculto"> al turno {t.numero}</span>
                  </button>
                ) : (
                  <>
                    <button className="boton ok" type="button" disabled={ocupado !== null} onClick={() => hacer(t, 'atendido')}>Atendido<span className="visualmente-oculto"> turno {t.numero}</span></button>
                    <button className="boton secundario" type="button" disabled={ocupado !== null} onClick={() => hacer(t, 'llamar')}>Volver a llamar<span className="visualmente-oculto"> al turno {t.numero}</span></button>
                    <button className="boton peligro" type="button" disabled={ocupado !== null} onClick={() => hacer(t, 'ausente')}>No se presentó<span className="visualmente-oculto"> turno {t.numero}</span></button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2>Cómo va el día</h2>
      <div className="grilla">
        <div className="dato"><span className="valor">{m.atendidos}</span><span className="nombre">atendidos de {m.total} turnos</span></div>
        <div className="dato"><span className="valor">{m.porcentajeAusentes === null ? '—' : `${m.porcentajeAusentes}%`}</span><span className="nombre">no se presentaron al llamado</span></div>
        <div className="dato"><span className="valor">{duracionLegible(m.respuestaMediana)}</span><span className="nombre">tardan en ver el aviso (mediana)</span></div>
        <div className="dato"><span className="valor">{duracionLegible(m.esperaMediana)}</span><span className="nombre">de espera hasta el llamado (mediana)</span></div>
      </div>

      {cerrados.length > 0 && (
        <details>
          <summary><h2 style={{ display: 'inline' }}>Ya atendidos o finalizados ({cerrados.length})</h2></summary>
          <ul className="cola">
            {cerrados.map((t) => (
              <li key={t.id} className="turno">
                <span className="num" aria-label={`Turno ${t.numero}`}>{t.numero}</span>
                <div>{t.alias && <strong>{t.alias} · </strong>}{{ atendido: 'Atendido', ausente: 'No se presentó', cancelado: 'Se fue (canceló)' }[t.estado as 'atendido']}</div>
                {t.estado !== 'cancelado' && (
                  <div className="acciones">
                    <button className="boton secundario" type="button" disabled={ocupado !== null} onClick={() => hacer(t, 'volver')}>Volver a la cola<span className="visualmente-oculto"> turno {t.numero}</span></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}
