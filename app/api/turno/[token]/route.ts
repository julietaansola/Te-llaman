import { intentoVigente } from '@/lib/avisos'
import { solicitarPrueba, suscripcionValida } from '@/lib/prueba-aviso'
import { enviarPush } from '@/lib/push'
import { NextResponse } from 'next/server'
import { cancelarTurno, confirmarTurno, guardarSuscripcion, reservarPrueba, turnoPorToken } from '@/lib/turnos'

export const dynamic = 'force-dynamic'
const sinCache = { 'cache-control': 'no-store' }

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const turno = await turnoPorToken((await params).token)
    if (!turno) return NextResponse.json({ error: 'no_encontrado' }, { status: 404, headers: sinCache })
    return NextResponse.json(turno, { headers: sinCache })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'servidor' }, { status: 503, headers: sinCache })
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const turno = await turnoPorToken(token)
    if (!turno) return NextResponse.json({ error: 'no_encontrado' }, { status: 404 })
    if (turno.vencido) return NextResponse.json({ error: 'vencido' }, { status: 409 })
    const body = (await req.json().catch(() => ({}))) as { accion?: string; sub?: unknown; intento?: unknown; pruebaId?: unknown; endpoint?: unknown }
    switch (body.accion) {
      case 'prueba': {
        const { status, respuesta, reintento } = await solicitarPrueba(token, turno.estado, body, reservarPrueba, enviarPush)
        const headers = reintento ? { ...sinCache, 'Retry-After': String(reintento) } : sinCache
        return NextResponse.json(respuesta, { status, headers })
      }
      case 'confirmar':
        if (turno.estado !== 'llamado' || !intentoVigente(body.intento, turno.llamados) ||
            !(await confirmarTurno(token, turno.llamados))) {
          return NextResponse.json({ error: 'llamado_cambio' }, { status: 409 })
        }
        break
      case 'cancelar': await cancelarTurno(token); break
      case 'push': {
        if (!suscripcionValida(body.sub)) return NextResponse.json({ error: 'suscripcion_invalida' }, { status: 400 })
        const { endpoint, keys } = body.sub
        if (!(await guardarSuscripcion(token, { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }))) {
          return NextResponse.json({ error: 'turno_inactivo' }, { status: 409 })
        }
        break
      }
      default: return NextResponse.json({ error: 'pedido_invalido' }, { status: 400 })
    }
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'servidor' }, { status: 503 })
  }
}
