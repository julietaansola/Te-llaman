'use server'
import { exigirPersonal } from '@/lib/auth'
import { borrarClaveApi, miSede, nuevaClaveApi } from '@/lib/panel'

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

export async function revocarClave(sedeId: string): Promise<{ error?: string }> {
  const { db } = await exigirPersonal()
  const sede = await miSede(db, sedeId)
  if (!sede) return { error: 'No encontramos la sala.' }
  try { await borrarClaveApi(db, sede.id); return {} } catch { return { error: 'No se pudo desactivar la clave.' } }
}
