'use client'
import { useActionState } from 'react'
import { darNumero } from './actions'

export default function NumeroMostrador({ sedeId, activa }: { sedeId: string; activa: boolean }) {
  const [estado, accion, enviando] = useActionState(darNumero, {})
  return (
    <form action={accion} className="tarjeta">
      <input type="hidden" name="id" value={sedeId} />
      <h2>Persona sin celular</h2>
      <p className="ayuda">Le das un número en el mostrador. Anotalo en un papel: cuando lo llames, aparece en la pantalla de la sala.</p>
      <button className="boton" type="submit" disabled={!activa || enviando}>
        {enviando ? 'Dando el número…' : 'Dar número en mostrador'}
      </button>
      {estado.numero != null && (
        <p className="aviso ok" role="status">
          Número para anotar
          <strong className="numero" style={{ display: 'block' }}>{estado.numero}</strong>
        </p>
      )}
      <div role="alert">{estado.error && <p className="aviso error">{estado.error}</p>}</div>
    </form>
  )
}
