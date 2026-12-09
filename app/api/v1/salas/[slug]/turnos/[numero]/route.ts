import { NextResponse } from 'next/server'
import { cuerpoJson, errorApi, sedeDeLaClave } from '@/lib/api'
import { aplicarAccion, type Accion } from '@/lib/panel'
import { diaLocal, limpiarTexto } from '@/lib/reglas'
import { ZONA_HORARIA } from '@/lib/env'

export const dynamic = 'force-dynamic'
const ACCIONES: Accion[] = ['llamar', 'atendido', 'ausente', 'volver']
const MENSAJES: Record<string, [number, string]> = {
  falta_box: [400, 'Para llamar hace falta "box", por ejemplo "Box 3".'],
  estado: [409, 'Ese turno ya fue atendido o cancelado.'],
  no_encontrado: [404, 'No hay un turno con ese número hoy en esta sala.'],
}

/** POST {"accion": "llamar" | "atendido" | "ausente" | "volver", "box": "Box 3"} sobre el turno de hoy con ese número. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string; numero: string }> }) {
  try {
    const { slug, numero } = await params
    const c = await sedeDeLaClave(req, slug)
    if ('error' in c) return c.error
    const n = Number(numero)
    if (!Number.isInteger(n) || n < 1 || n > 100000) return errorApi(400, 'numero_invalido', 'El número de turno tiene que ser un entero positivo.')
    const body = await cuerpoJson(req)
    const accion = String(body.accion ?? '') as Accion
    if (!ACCIONES.includes(accion)) return errorApi(400, 'accion_invalida', `"accion" tiene que ser una de: ${ACCIONES.join(', ')}.`)
    const { data: t, error } = await c.db.from('turnos').select('id')
      .eq('sede_id', c.sede.id).eq('dia', diaLocal(new Date(), ZONA_HORARIA)).eq('numero', n).maybeSingle()
    if (error) throw new Error(`api: ${error.code}`)
    if (!t) return errorApi(404, 'no_encontrado', MENSAJES.no_encontrado[1])
    const r = await aplicarAccion(c.db, c.sede, t.id, accion, limpiarTexto(body.box, 30))
    if (!r.ok) { const [s, m] = MENSAJES[r.motivo] ?? [409, r.motivo]; return errorApi(s, r.motivo, m) }
    return NextResponse.json({ ok: true, numero: n, accion, aviso_push: r.push })
  } catch (e) {
    console.error(e)
    return errorApi(503, 'servidor', 'El servidor no pudo responder. Reintentá en unos segundos.')
  }
}
