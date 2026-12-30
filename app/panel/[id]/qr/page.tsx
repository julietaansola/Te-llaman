import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import QRCode from 'qrcode'
import { exigirPersonal } from '@/lib/auth'
import { miSede } from '@/lib/panel'
import { origenPublico } from '@/lib/origen'
import { Logotipo, Numerito } from '@/app/Numerito'
import BotonImprimir from './BotonImprimir'

export const metadata: Metadata = { title: 'Cartel con QR' }
export const dynamic = 'force-dynamic'

export default async function Cartel({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { db } = await exigirPersonal()
  const sede = await miSede(db, id)
  if (!sede) notFound()
  const url = `${await origenPublico()}/s/${sede.slug}`
  const qr = await QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 2, width: 640 })
  return (
    <div className="contenedor cartel">
      <p className="no-imprimir" style={{ textAlign: 'left' }}><Link href={`/panel/${sede.id}`}>← Volver a la cola</Link></p>
      <Numerito pose="saludar" texto="vos" />
      <h1>¿No escuchás bien el llamado?</h1>
      <p className="lead" style={{ fontSize: '1.5rem' }}>Escaneá este código con la cámara del celular y sacá tu número.<br />
        <strong>Cuando te llamen, tu celular vibra y te dice a dónde ir.</strong></p>
      <img src={qr} alt={`Código QR para sacar número en ${sede.nombre}`} width={420} height={420} />
      <p style={{ fontSize: '1.3rem' }}>{sede.nombre}</p>
      <p style={{ fontSize: '1.1rem', wordBreak: 'break-all' }}>O entrá a: <strong>{url}</strong></p>
      <p>Gratis. No hace falta instalar nada ni dar tu nombre.</p>
      <p className="firma"><span className="visualmente-oculto">Te llaman</span><Logotipo /></p>
      <BotonImprimir />
    </div>
  )
}
