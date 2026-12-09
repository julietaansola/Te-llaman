'use client'
import { useActionState } from 'react'
import { nuevaSede } from './actions'

export default function FormSede() {
  const [estado, accion, enviando] = useActionState(nuevaSede, {})
  return (
    <form action={accion} className="tarjeta">
      <label htmlFor="nombre">Nombre de la sala de espera
        <span className="ayuda">Lo ven las personas al escanear el QR. Por ejemplo: “Guardia Hospital Piñero” o “CAPS 5 — Clínica”.</span>
      </label>
      <input id="nombre" name="nombre" type="text" required minLength={2} maxLength={80} />
      <div role="alert">{estado.error && <p className="aviso error">{estado.error}</p>}</div>
      <p><button className="boton" type="submit" disabled={enviando}>{enviando ? 'Creando…' : 'Crear sala'}</button></p>
    </form>
  )
}
