import 'server-only'
import { NextResponse } from 'next/server'
import { adminDb } from './db'
import { claveDesdeEncabezado, diaLocal, hashClave } from './reglas'
import { ZONA_HORARIA } from './env'
import { COLUMNAS_PANEL, type Sede, type TurnoPanel } from './types'
import type { Db } from './panel'

/**
 * API para sistemas externos (el software del consultorio, una automatización, un botón físico).
 * Cada sala tiene su clave; la clave solo sirve para esa sala.
 */
export async function sedeDeLaClave(req: Request, slug: string): Promise<{ sede: Sede; db: Db } | { error: NextResponse }> {
  const clave = claveDesdeEncabezado(req.headers.get('authorization'))
  if (!clave) return { error: errorApi(401, 'falta_clave', 'Mandá la clave de la sala en el encabezado Authorization: Bearer tl_...') }
  const db = adminDb() as unknown as Db
  const { data, error } = await db.from('sedes').select('id,nombre,slug,activa,created_at')
    .eq('api_clave_hash', await hashClave(clave)).eq('slug', slug).maybeSingle()
  if (error) throw new Error(`api: ${error.code}`)
  if (!data) return { error: errorApi(401, 'clave_invalida', 'La clave no corresponde a esta sala, o fue reemplazada.') }
  return { sede: data as Sede, db }
}

export function errorApi(status: number, codigo: string, mensaje: string) {
  return NextResponse.json({ error: codigo, mensaje }, { status, headers: { 'cache-control': 'no-store' } })
}

export async function colaDeHoy(db: Db, sedeId: string): Promise<TurnoPanel[]> {
  const { data, error } = await db.from('turnos').select(COLUMNAS_PANEL)
    .eq('sede_id', sedeId).eq('dia', diaLocal(new Date(), ZONA_HORARIA)).order('numero')
  if (error) throw new Error(`api cola: ${error.code}`)
  return (data ?? []) as unknown as TurnoPanel[]
}

/** Lo que devuelve la API sobre un turno: sin token ni datos internos. */
export function turnoParaApi(t: TurnoPanel) {
  return {
    numero: t.numero, estado: t.estado, box: t.box, alias: t.alias, aviso_visual: t.aviso_visual, llamados: t.llamados,
    creado_at: t.creado_at, llamado_at: t.llamado_at, confirmado_at: t.confirmado_at, finalizado_at: t.finalizado_at,
  }
}

export async function cuerpoJson(req: Request): Promise<Record<string, unknown>> {
  if (!(req.headers.get('content-type') ?? '').includes('application/json')) return {}
  const b = await req.json().catch(() => ({}))
  return b && typeof b === 'object' ? (b as Record<string, unknown>) : {}
}
