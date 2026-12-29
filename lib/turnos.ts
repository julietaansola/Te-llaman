import 'server-only'
import { ESPERA_PRUEBA_S } from './prueba-aviso'
import { adminDb } from './db'
import { diaLocal, ErrorDeCupo, generarToken, turnoVencido } from './reglas'
import { topeTurnosPorDia, ZONA_HORARIA } from './env'
import type { TurnoPublico, Sede } from './types'

export async function sedePorSlug(slug: string): Promise<Pick<Sede, 'id' | 'nombre' | 'slug' | 'activa'> | null> {
  const { data, error } = await adminDb().from('sedes').select('id,nombre,slug,activa').eq('slug', slug).maybeSingle()
  if (error) throw new Error(`sede: ${error.code}`)
  return data
}

/**
 * Saca un turno nuevo. El número es el siguiente del día en esa sede; si dos personas lo sacan
 * al mismo tiempo, la restricción única (sede_id, dia, numero) rechaza a una y se reintenta.
 */
export async function sacarTurno(sedeId: string, alias: string, avisoVisual: boolean) {
  const db = adminDb()
  const dia = diaLocal(new Date(), ZONA_HORARIA)
  const { count, error: e0 } = await db.from('turnos').select('id', { count: 'exact', head: true })
    .eq('sede_id', sedeId).eq('dia', dia)
  if (e0) throw new Error(`turno: ${e0.code}`)
  if ((count ?? 0) >= topeTurnosPorDia()) throw new ErrorDeCupo('tope_dia')
  for (let intento = 0; intento < 6; intento++) {
    const { data: ultimo, error: e1 } = await db.from('turnos').select('numero')
      .eq('sede_id', sedeId).eq('dia', dia).order('numero', { ascending: false }).limit(1).maybeSingle()
    if (e1) throw new Error(`turno: ${e1.code}`)
    const numero = (ultimo?.numero ?? 0) + 1
    const token = generarToken()
    const { error } = await db.from('turnos').insert({
      sede_id: sedeId, dia, numero, token, alias: alias || null, aviso_visual: avisoVisual,
    })
    if (!error) return { token, numero }
    if (error.code !== '23505' && error.code !== 'WRITE_CONFLICT') throw new Error(`turno: ${error.code}`)
  }
  throw new Error('turno: demasiados reintentos')
}

export async function turnoPorToken(token: string): Promise<TurnoPublico | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null
  const db = adminDb()
  const { data: t, error } = await db.from('turnos')
    .select('sede_id,dia,numero,estado,box,llamados,llamado_at,confirmado_at,sedes(nombre,slug)')
    .eq('token', token).maybeSingle()
  if (error) throw new Error(`turno: ${error.code}`)
  if (!t) return null
  const diaTurno = String(t.dia).slice(0, 10)
  const vencido = turnoVencido(diaTurno, diaLocal(new Date(), ZONA_HORARIA), t.estado)
  let delante = 0
  if (t.estado === 'esperando' && !vencido) {
    const { count, error: e2 } = await db.from('turnos').select('id', { count: 'exact', head: true })
      .eq('sede_id', t.sede_id).eq('dia', t.dia).eq('estado', 'esperando').lt('numero', t.numero)
    if (e2) throw new Error(`turno: ${e2.code}`)
    delante = count ?? 0
  }
  const sede = (Array.isArray(t.sedes) ? t.sedes[0] : t.sedes) as { nombre: string; slug: string }
  return {
    numero: t.numero, estado: t.estado, box: t.box, llamados: t.llamados,
    llamado_at: t.llamado_at, confirmado_at: t.confirmado_at, delante, vencido, sede,
  }
}

/** La persona tocó "Voy en camino": registra cuánto tardó en enterarse (la métrica central). */
export async function confirmarTurno(token: string, intento: number) {
  const { data, error } = await adminDb().from('turnos').update({ confirmado_at: new Date().toISOString() })
    .eq('token', token).eq('estado', 'llamado').eq('llamados', intento).is('confirmado_at', null)
    .select('numero').maybeSingle()
  if (error) throw new Error(`confirmar: ${error.code}`)
  if (data) return true
  // Un reintento de red de la misma confirmación es idempotente.
  const t = await turnoPorToken(token)
  return t?.estado === 'llamado' && t.llamados === intento && !!t.confirmado_at
}

export async function cancelarTurno(token: string) {
  const { error } = await adminDb().from('turnos').update({ estado: 'cancelado', finalizado_at: new Date().toISOString() })
    .eq('token', token).eq('estado', 'esperando')
  if (error) throw new Error(`cancelar: ${error.code}`)
}

export async function guardarSuscripcion(token: string, sub: unknown) {
  const { data, error } = await adminDb().from('turnos').update({ push_sub: sub }).eq('token', token)
    .in('estado', ['esperando', 'llamado']).select('numero').maybeSingle()
  if (error) throw new Error(`push: ${error.code}`)
  return !!data
}

/** Para la pantalla pública de la sala: solo número y box, nunca nombres. */
export async function ultimosLlamados(sedeId: string) {
  const dia = diaLocal(new Date(), ZONA_HORARIA)
  const { data, error } = await adminDb().from('turnos').select('numero,box,llamado_at,estado')
    .eq('sede_id', sedeId).eq('dia', dia).in('estado', ['llamado', 'atendido'])
    .not('llamado_at', 'is', null).order('llamado_at', { ascending: false }).limit(6)
  if (error) throw new Error(`pantalla: ${error.code}`)
  return data ?? []
}

/** La condición y la reserva son un único UPDATE, incluso entre dos pestañas.
 * Nunca se usa el endpoint recibido del navegador como destino del envío. */
export async function reservarPrueba(token: string) {
  const ahora = new Date()
  const umbral = new Date(ahora.getTime() - ESPERA_PRUEBA_S * 1000)
  const { data, error } = await adminDb().from('turnos')
    .update({ prueba_push_at: ahora.toISOString() })
    .eq('token', token).eq('estado', 'esperando').eq('dia', diaLocal(ahora, ZONA_HORARIA))
    .lt('prueba_push_at', umbral.toISOString())
    .select('push_sub').maybeSingle()
  if (error) throw new Error(`prueba: ${error.code}`)
  return data
}
