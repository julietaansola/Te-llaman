import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { sedePorSlug } from '@/lib/turnos'
import Pantalla from './Pantalla'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Pantalla de la sala', robots: { index: false } }

export default async function PaginaPantalla({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const sede = await sedePorSlug(slug)
  if (!sede) notFound()
  return <Pantalla slug={sede.slug} nombre={sede.nombre} />
}
