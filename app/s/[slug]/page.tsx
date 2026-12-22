import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { sedePorSlug, turnoPorToken } from '@/lib/turnos'
import FormTurno from './FormTurno'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Sacar número' }

export default async function SacarNumero({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const sede = await sedePorSlug(slug)
  if (!sede) notFound()
  // Si ya sacó un número hoy y sigue activo, se lo mostramos en vez de darle otro.
  // Un número de ayer (aunque siga "esperando" en la base) no bloquea el de hoy.
  const previo = (await cookies()).get(`tl_${sede.slug}`)?.value
  const turno = previo ? await turnoPorToken(previo).catch(() => null) : null
  const vigente = turno && !turno.vencido && (turno.estado === 'esperando' || turno.estado === 'llamado') ? turno : null
  return (
    <div className="contenedor angosto">
      <p className="lead" style={{ marginBottom: 0 }}>Estás en</p>
      <h1 style={{ marginTop: 0 }}>{sede.nombre}</h1>
      {!sede.activa && !vigente ? (
        <p className="aviso error">Esta sala no está recibiendo turnos ahora.</p>
      ) : vigente ? (
        <div className="aviso">
          <p>Ya tenés el <strong>número {vigente.numero}</strong>.</p>
          <Link className="boton grande" href={`/t/${previo}`}>Ver mi número</Link>
        </div>
      ) : (
        <>
          <p>Sacá tu número y quedate cerca. <strong>Cuando te llamen, vas a ver a dónde ir. Si tu celular lo permite, también puede vibrar.</strong></p>
          <FormTurno slug={sede.slug} />
        </>
      )}
    </div>
  )
}
