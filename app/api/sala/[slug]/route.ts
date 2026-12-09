import { NextResponse } from 'next/server'
import { sedePorSlug, ultimosLlamados } from '@/lib/turnos'

export const dynamic = 'force-dynamic'

// Pública: la pantalla de la sala muestra solo números y boxes, nunca nombres.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const sede = await sedePorSlug((await params).slug)
    if (!sede) return NextResponse.json({ error: 'no_encontrada' }, { status: 404 })
    const llamados = await ultimosLlamados(sede.id)
    return NextResponse.json({ nombre: sede.nombre, llamados: llamados.map(({ numero, box, llamado_at }) => ({ numero, box, llamado_at })) }, { headers: { 'cache-control': 'no-store' } })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'servidor' }, { status: 503 })
  }
}
