'use client'
import { useActionState, useState } from 'react'
import { ingresar, type Estado } from './actions'

export default function FormIngreso({ registro }: { registro: 'abierto' | 'cerrado' | 'codigo' }) {
  const [modo, setModo] = useState<'ingreso' | 'registro'>('ingreso')
  const [estado, accion, enviando] = useActionState<Estado, FormData>(ingresar, {})
  return (
    <form action={accion} noValidate={false}>
      {registro === 'cerrado' ? (
        <p className="ayuda">El alta de cuentas nuevas está cerrada.</p>
      ) : (
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="visualmente-oculto">¿Ya tenés cuenta?</legend>
          <div className="fila" role="radiogroup" aria-label="¿Ya tenés cuenta?">
            <button type="button" className={`boton ${modo === 'ingreso' ? '' : 'secundario'}`} aria-pressed={modo === 'ingreso'} onClick={() => setModo('ingreso')}>Ya tengo cuenta</button>
            <button type="button" className={`boton ${modo === 'registro' ? '' : 'secundario'}`} aria-pressed={modo === 'registro'} onClick={() => setModo('registro')}>Crear cuenta</button>
          </div>
        </fieldset>
      )}
      <input type="hidden" name="modo" value={modo} />
      {modo === 'registro' && registro !== 'cerrado' && (
        <>
          <label htmlFor="nombre">Tu nombre <span className="ayuda">Opcional. Solo lo ves vos.</span></label>
          <input id="nombre" name="nombre" type="text" autoComplete="name" maxLength={80} />
          {registro === 'codigo' && (
            <>
              <label htmlFor="codigo">Código de la institución <span className="ayuda">Te lo da quien administra Te llaman.</span></label>
              <input id="codigo" name="codigo" type="text" required autoComplete="off" maxLength={80} />
            </>
          )}
        </>
      )}
      <label htmlFor="email">Correo electrónico</label>
      <input id="email" name="email" type="email" autoComplete="email" required inputMode="email" />
      <label htmlFor="password">Contraseña {modo === 'registro' && <span className="ayuda">Al menos 8 caracteres.</span>}</label>
      <input id="password" name="password" type="password" required minLength={8}
        autoComplete={modo === 'registro' ? 'new-password' : 'current-password'} />
      <div role="alert" aria-live="assertive">
        {estado.error && <p className="aviso error">{estado.error}</p>}
      </div>
      <p><button className="boton grande" type="submit" disabled={enviando}>
        {enviando ? 'Un momento…' : modo === 'registro' ? 'Crear cuenta y entrar' : 'Entrar al panel'}
      </button></p>
    </form>
  )
}
