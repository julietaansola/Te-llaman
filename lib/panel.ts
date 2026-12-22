import 'server-only'
import type { userDb } from './db'
import { adminDb } from './db'
import { diaLocal, slugDesde } from './reglas'
import { ZONA_HORARIA } from './env'
import { enviarPush } from './push'
import { COLUMNAS_PANEL, type Sede, type TurnoPanel } from './types'

export type Db = ReturnType<typeof userDb>

export async function misSedes(db: Db): Promise<Sede[]> {
  const { data, error } = await db.from('sedes').select('id,nombre,slug,activa,created_at').order('created_at')
  if (error) throw new Error(`sedes: ${error.code}`)
  return data ?? []
}

export async function miSede(db: Db, id: string): Promise<Sede | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await db.from('sedes').select('id,nombre,slug,activa,created_at,api_clave_pista,api_clave_creada_at').eq('id', id).maybeSingle()
  if (error) throw new Error(`sede: ${error.code}`)
  return data
}

export async function crearSede(db: Db, nombre: string): Promise<Sede> {
  const base = slugDesde(nombre) || 'sala'
  for (let intento = 0; intento < 5; intento++) {
    const sufijo = Math.random().toString(36).slice(2, 6)
    const slug = `${base}-${sufijo}`.replace(/^-/, '')
    const { data, error } = await db.from('sedes').insert({ nombre, slug }).select('id,nombre,slug,activa,created_at').single()
    if (!error) return data
    if (error.code !== '23505' && error.code !== 'WRITE_CONFLICT') throw new Error(`crear sede: ${error.code}`)
  }
  throw new Error('crear sede: no se encontró un enlace libre')
}

export async function colaDelDia(db: Db, sedeId: string): Promise<TurnoPanel[]> {
  const dia = diaLocal(new Date(), ZONA_HORARIA)
  const { data, error } = await db.from('turnos').select(COLUMNAS_PANEL).eq('sede_id', sedeId).eq('dia', dia).order('numero')
  if (error) throw new Error(`cola: ${error.code}`)
  return (data ?? []) as unknown as TurnoPanel[]
}

export type Accion = 'llamar' | 'atendido' | 'ausente' | 'volver'

/**
 * Cambia el estado de un turno como el personal (RLS garantiza que sea de su sede).
 * Al llamar, además manda el aviso push al celular de la persona.
 */
export async function aplicarAccion(db: Db, sede: Sede, turnoId: string, accion: Accion, box: string, soloEnEspera = false) {
  const ahora = new Date().toISOString()
  const { data: actual, error: e0 } = await db.from('turnos').select('id,numero,estado,llamados')
    .eq('id', turnoId).eq('sede_id', sede.id).maybeSingle()
  if (e0) throw new Error(`turno: ${e0.code}`)
  if (!actual) return { ok: false as const, motivo: 'no_encontrado' }

  let cambios: Record<string, unknown>
  switch (accion) {
    case 'llamar':
      if (soloEnEspera && actual.estado !== 'esperando') return { ok: false as const, motivo: 'conflicto' }
      if (!box) return { ok: false as const, motivo: 'falta_box' }
      if (!['esperando', 'llamado', 'ausente'].includes(actual.estado)) return { ok: false as const, motivo: 'estado' }
      cambios = { estado: 'llamado', box, llamados: actual.llamados + 1, llamado_at: ahora, finalizado_at: null }
      break
    case 'atendido':
    case 'ausente':
      cambios = { estado: accion, finalizado_at: ahora }
      break
    case 'volver': // deshacer: vuelve a la cola
      cambios = { estado: 'esperando', box: null, finalizado_at: null }
      break
  }
  // Evitar que dos mostradores escriban la misma revisión y envíen dos avisos.
  const { data: escrito, error } = await db.from('turnos').update(cambios)
    .eq('id', turnoId).eq('sede_id', sede.id).eq('estado', actual.estado)
    .eq('llamados', actual.llamados).select('id').maybeSingle()
  if (error) throw new Error(`accion: ${error.code}`)

  if (!escrito) return { ok: false as const, motivo: 'conflicto' }

  let push: string = 'apagado'
  if (accion === 'llamar') {
    // La suscripción push no es visible para el personal (grant por columnas): la lee el servidor.
    const admin = adminDb()
    const { data: t } = await admin.from('turnos').select('token,push_sub')
      .eq('id', turnoId).eq('estado', 'llamado').eq('llamados', actual.llamados + 1).maybeSingle()
    if (t?.push_sub) {
      push = await enviarPush(t.push_sub, {
        titulo: `¡Te llaman! Turno ${actual.numero}`,
        cuerpo: `Andá a ${box} · ${sede.nombre}`,
        url: `/t/${t.token}`,
        etiqueta: `turno-${turnoId}`,
      })
      if (push === 'vencida') await admin.from('turnos').update({ push_sub: null }).eq('id', turnoId)
    }
  }
  return { ok: true as const, push }
}

/** Genera una clave de API nueva para la sala (reemplaza la anterior) y la devuelve una sola vez. */
export async function nuevaClaveApi(db: Db, sedeId: string): Promise<string> {
  const { generarClaveApi, hashClave } = await import('./reglas')
  const clave = generarClaveApi()
  const { data, error } = await db.from('sedes').update({
    api_clave_hash: await hashClave(clave),
    api_clave_pista: clave.slice(-4),
    api_clave_creada_at: new Date().toISOString(),
  }).eq('id', sedeId).select('id')
  if (error) throw new Error(`clave: ${error.code}`)
  if (!data?.length) throw new Error('clave: sala no encontrada')
  return clave
}

export async function borrarClaveApi(db: Db, sedeId: string) {
  const { error } = await db.from('sedes').update({ api_clave_hash: null, api_clave_pista: null, api_clave_creada_at: null }).eq('id', sedeId)
  if (error) throw new Error(`clave: ${error.code}`)
}
