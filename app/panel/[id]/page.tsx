import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { exigirPersonal } from '@/lib/auth'
import { colaDelDia, miSede } from '@/lib/panel'
import Cola from './Cola'
import ConexionSistema from './ConexionSistema'
import NumeroMostrador from './NumeroMostrador'
import { alternarSala } from './actions'
import { origenPublico } from '@/lib/origen'

export const metadata: Metadata = { title: 'Cola del día' }
export const dynamic = 'force-dynamic'

export default async function PaginaCola({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { db } = await exigirPersonal()
  const sede = await miSede(db, id)
  if (!sede) notFound()
  const turnos = await colaDelDia(db, sede.id)
  return (
    <div className="contenedor">
      <p><Link href="/panel">← Mis salas</Link></p>
      <h1>{sede.nombre}</h1>
      {!sede.activa && <p className="aviso error">La sala está pausada: nadie puede sacar número hasta que la reanudes. Los que ya tienen número siguen en la cola.</p>}
      <div className="fila no-imprimir">
        <Link className="boton secundario" href={`/panel/${sede.id}/qr`}>Cartel con QR</Link>
        <Link className="boton secundario" href={`/s/${sede.slug}/pantalla`} target="_blank">Pantalla para la sala ↗</Link>
        <form action={alternarSala}>
          <input type="hidden" name="id" value={sede.id} />
          <button className="boton secundario" type="submit">{sede.activa ? 'Pausar la sala' : 'Reanudar la sala'}</button>
        </form>
      </div>
      <NumeroMostrador sedeId={sede.id} activa={sede.activa} />
      <Cola sedeId={sede.id} inicial={turnos} />
      <ConexionSistema sedeId={sede.id} slug={sede.slug} origen={await origenPublico()} pista={sede.api_clave_pista ?? null} />
    </div>
  )
}
