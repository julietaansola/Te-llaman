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
  const previo = (await cookies()).get(`tl_${sede.slug}`)?.value
  const turno = previo ? await turnoPorToken(previo).catch(() => null) : null
  const activo = turno && (turno.estado === 'esperando' || turno.estado === 'llamado')
  return (
    <div className="contenedor angosto">
      <p className="lead" style={{ marginBottom: 0 }}>Estás en</p>
      <h1 style={{ marginTop: 0 }}>{sede.nombre}</h1>
      {!sede.activa ? (
        <p className="aviso error">Esta sala no está recibiendo turnos ahora.</p>
      ) : activo ? (
        <div className="aviso">
          <p>Ya tenés el <strong>número {turno.numero}</strong>.</p>
          <Link className="boton grande" href={`/t/${previo}`}>Ver mi número</Link>
        </div>
      ) : (
        <>
          <p>Sacá tu número y quedate cerca. <strong>Cuando te llamen, tu celular vibra, la pantalla destella y te dice a dónde ir.</strong></p>
          <FormTurno slug={sede.slug} />
        </>
      )}
    </div>
  )
}
