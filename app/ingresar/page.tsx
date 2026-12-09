import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { sesionDelPersonal } from '@/lib/auth'
import FormIngreso from './FormIngreso'

export const metadata: Metadata = { title: 'Ingresar' }
export const dynamic = 'force-dynamic'

export default async function Ingresar() {
  if (await sesionDelPersonal()) redirect('/panel')
  return (
    <div className="contenedor angosto">
      <h1>Panel del personal</h1>
      <p>Entrá para crear tu sala de espera y llamar a las personas. Quien espera no necesita cuenta.</p>
      <FormIngreso />
    </div>
  )
}
