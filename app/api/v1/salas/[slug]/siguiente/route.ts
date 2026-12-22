import { NextResponse } from 'next/server'
import { colaDeHoy, cuerpoJson, errorApi, sedeDeLaClave } from '@/lib/api'
import { aplicarAccion } from '@/lib/panel'
import { limpiarTexto } from '@/lib/reglas'

export const dynamic = 'force-dynamic'

/** POST {"box": "Box 3"}: llama a la próxima persona que espera. Pensado para un botón físico o un atajo. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const c = await sedeDeLaClave(req, (await params).slug)
    if ('error' in c) return c.error
    const box = limpiarTexto((await cuerpoJson(req)).box, 30)
    if (!box) return errorApi(400, 'falta_box', 'Para llamar hace falta "box", por ejemplo "Box 3".')
    const siguiente = (await colaDeHoy(c.db, c.sede.id)).find((t) => t.estado === 'esperando')
    if (!siguiente) return errorApi(404, 'cola_vacia', 'No hay nadie esperando.')
    const r = await aplicarAccion(c.db, c.sede, siguiente.id, 'llamar', box, true)
    if (!r.ok) return errorApi(409, r.motivo, 'No se pudo llamar. Reintentá.')
    return NextResponse.json({ ok: true, numero: siguiente.numero, alias: siguiente.alias, box, aviso_push: r.push })
  } catch (e) {
    console.error(e)
    return errorApi(503, 'servidor', 'El servidor no pudo responder. Reintentá en unos segundos.')
  }
}
