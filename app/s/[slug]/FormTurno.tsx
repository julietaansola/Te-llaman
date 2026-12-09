'use client'
import { useActionState } from 'react'
import { pedirTurno } from './actions'

export default function FormTurno({ slug }: { slug: string }) {
  const [estado, accion, enviando] = useActionState(pedirTurno, {})
  return (
    <form action={accion}>
      <input type="hidden" name="slug" value={slug} />
      <label htmlFor="alias">¿Cómo te llamamos? <span className="ayuda">Opcional. Un nombre o apodo para que el personal te reconozca. No pongas tu DNI.</span></label>
      <input id="alias" name="alias" type="text" maxLength={40} autoComplete="given-name" />
      <label className="check">
        <input type="checkbox" name="aviso_visual" value="si" />
        <span>Tengo dificultades para escuchar el llamado <span className="ayuda">El personal va a ver que necesitás aviso visual.</span></span>
      </label>
      <div role="alert">{estado.error && <p className="aviso error">{estado.error}</p>}</div>
      <button className="boton grande" type="submit" disabled={enviando}>{enviando ? 'Sacando tu número…' : 'Sacar mi número'}</button>
    </form>
  )
}
