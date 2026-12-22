import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { turnoPorToken } from '@/lib/turnos'
import { clavePublicaPush } from '@/lib/push'
import TurnoVivo from './TurnoVivo'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Mi número', robots: { index: false } }

export default async function MiTurno({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const turno = await turnoPorToken(token)
  if (!turno) notFound()
  return <TurnoVivo key={token} token={token} inicial={turno} clavePush={clavePublicaPush()} />
}
