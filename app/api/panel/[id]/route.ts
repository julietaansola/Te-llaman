import { NextResponse } from 'next/server'
import { sesionDelPersonal } from '@/lib/auth'
import { aplicarAccion, colaDelDia, miSede, type Accion } from '@/lib/panel'
import { limpiarTexto } from '@/lib/reglas'

export const dynamic = 'force-dynamic'
const ACCIONES: Accion[] = ['llamar', 'atendido', 'ausente', 'volver']

async function contexto(params: Promise<{ id: string }>) {
  const sesion = await sesionDelPersonal()
  if (!sesion) return { error: NextResponse.json({ error: 'sin_sesion' }, { status: 401 }) }
  const sede = await miSede(sesion.db, (await params).id)
  if (!sede) return { error: NextResponse.json({ error: 'no_encontrada' }, { status: 404 }) }
  return { sesion, sede }
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const c = await contexto(params)
    if ('error' in c) return c.error
    return NextResponse.json({ turnos: await colaDelDia(c.sesion.db, c.sede.id) }, { headers: { 'cache-control': 'no-store' } })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'servidor' }, { status: 503 })
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const c = await contexto(params)
    if ('error' in c) return c.error
    const body = (await req.json().catch(() => ({}))) as { turnoId?: string; accion?: string; box?: string }
    const accion = body.accion as Accion
    if (!ACCIONES.includes(accion) || !body.turnoId || !/^[0-9a-f-]{36}$/i.test(body.turnoId)) {
      return NextResponse.json({ error: 'pedido_invalido' }, { status: 400 })
    }
    const r = await aplicarAccion(c.sesion.db, c.sede, body.turnoId, accion, limpiarTexto(body.box, 30))
    if (!r.ok) return NextResponse.json({ error: r.motivo }, { status: r.motivo === 'no_encontrado' ? 404 : 409 })
    return NextResponse.json(r)
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'servidor' }, { status: 503 })
  }
}
