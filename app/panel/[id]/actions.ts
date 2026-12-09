'use server'
import { redirect } from 'next/navigation'
import { exigirPersonal } from '@/lib/auth'
import { borrarClaveApi, miSede, nuevaClaveApi } from '@/lib/panel'
import { sacarTurno } from '@/lib/turnos'
import { esErrorDeCupo, mensajeDeCupo } from '@/lib/reglas'

export async function generarClave(sedeId: string): Promise<{ clave?: string; error?: string }> {
  const { db } = await exigirPersonal()
  const sede = await miSede(db, sedeId)
  if (!sede) return { error: 'No encontramos la sala.' }
  try {
    return { clave: await nuevaClaveApi(db, sede.id) }
  } catch (e) {
    console.error(e)
    return { error: 'No se pudo generar la clave. Probá de nuevo.' }
  }
}

/** El dueño puede cambiar `activa`: en sedes el UPDATE es de toda la tabla y la política RLS exige owner_id. */
export async function alternarSala(form: FormData) {
  const { db } = await exigirPersonal()
  const sede = await miSede(db, String(form.get('id') ?? ''))
  if (!sede) redirect('/panel')
  const { data, error } = await db.from('sedes').update({ activa: !sede.activa }).eq('id', sede.id).select('id')
  if (error || !data?.length) throw new Error(`sala: ${error?.code ?? 'sin_fila'}`)
  redirect(`/panel/${sede.id}`)
}

/** Número de mostrador para quien no tiene celular. El INSERT lo hace el servidor: el personal no puede insertar turnos. */
export async function darNumero(_prev: { numero?: number; error?: string }, form: FormData): Promise<{ numero?: number; error?: string }> {
  const { db } = await exigirPersonal()
  const sede = await miSede(db, String(form.get('id') ?? ''))
  if (!sede) return { error: 'No encontramos la sala.' }
  if (!sede.activa) return { error: 'La sala está pausada.' }
  try {
    const { numero } = await sacarTurno(sede.id, '', false)
    return { numero }
  } catch (e) {
    if (esErrorDeCupo(e)) return { error: mensajeDeCupo(e.codigo) }
    console.error(e)
    return { error: 'No pudimos dar el número. Probá de nuevo.' }
  }
}

export async function revocarClave(sedeId: string): Promise<{ error?: string }> {
  const { db } = await exigirPersonal()
  const sede = await miSede(db, sedeId)
  if (!sede) return { error: 'No encontramos la sala.' }
  try { await borrarClaveApi(db, sede.id); return {} } catch { return { error: 'No se pudo desactivar la clave.' } }
}
