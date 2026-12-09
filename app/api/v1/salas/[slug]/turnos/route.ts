import { NextResponse } from 'next/server'
import { colaDeHoy, cuerpoJson, errorApi, sedeDeLaClave, turnoParaApi } from '@/lib/api'
import { sacarTurno } from '@/lib/turnos'
import { esErrorDeCupo, limpiarTexto, mensajeDeCupo } from '@/lib/reglas'
import { origenPublico } from '@/lib/origen'

export const dynamic = 'force-dynamic'
type Ctx = { params: Promise<{ slug: string }> }

/** GET: la cola de hoy de la sala. */
export async function GET(req: Request, { params }: Ctx) {
  try {
    const c = await sedeDeLaClave(req, (await params).slug)
    if ('error' in c) return c.error
    const turnos = await colaDeHoy(c.db, c.sede.id)
    return NextResponse.json({ sala: c.sede.nombre, turnos: turnos.map(turnoParaApi) }, { headers: { 'cache-control': 'no-store' } })
  } catch (e) {
    console.error(e)
    return errorApi(503, 'servidor', 'El servidor no pudo responder. Reintentá en unos segundos.')
  }
}

/**
 * POST: saca un número en nombre de una persona (por ejemplo, cuando recepción la marca como presente).
 * Devuelve el enlace personal para mandarle por WhatsApp, SMS o imprimir como QR.
 */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const c = await sedeDeLaClave(req, (await params).slug)
    if ('error' in c) return c.error
    if (!c.sede.activa) return errorApi(409, 'sala_inactiva', 'La sala no está recibiendo turnos.')
    const body = await cuerpoJson(req)
    const { token, numero } = await sacarTurno(c.sede.id, limpiarTexto(body.alias, 40), body.aviso_visual === true)
    return NextResponse.json({ numero, enlace: `${await origenPublico()}/t/${token}` }, { status: 201 })
  } catch (e) {
    if (esErrorDeCupo(e)) return errorApi(409, e.codigo, mensajeDeCupo(e.codigo))
    console.error(e)
    return errorApi(503, 'servidor', 'El servidor no pudo responder. Reintentá en unos segundos.')
  }
}
