import type { Metadata } from 'next'
import Link from 'next/link'
import { exigirPersonal } from '@/lib/auth'
import { misSedes } from '@/lib/panel'
import { salir } from '../ingresar/actions'
import FormSede from './FormSede'

export const metadata: Metadata = { title: 'Mis salas' }
export const dynamic = 'force-dynamic'

export default async function Panel() {
  const { db, user } = await exigirPersonal()
  const sedes = await misSedes(db)
  return (
    <div className="contenedor">
      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <h1>Mis salas de espera</h1>
        <form action={salir}><button className="boton secundario" type="submit">Salir</button></form>
      </div>
      <p className="ayuda">Sesión iniciada como {user.email ?? 'personal'}.</p>
      {sedes.length === 0 ? (
        <p>Todavía no creaste ninguna sala. Empezá por acá:</p>
      ) : (
        <ul className="cola">
          {sedes.map((s) => (
            <li key={s.id} className="tarjeta fila" style={{ justifyContent: 'space-between', margin: 0 }}>
              <strong style={{ fontSize: '1.2rem' }}>{s.nombre}</strong>
              <span className="fila">
                <Link className="boton" href={`/panel/${s.id}`}>Abrir la cola</Link>
                <Link className="boton secundario" href={`/panel/${s.id}/qr`}>Cartel con QR</Link>
              </span>
            </li>
          ))}
        </ul>
      )}
      <h2>Crear una sala nueva</h2>
      <FormSede />
    </div>
  )
}
