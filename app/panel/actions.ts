'use server'
import { redirect } from 'next/navigation'
import { exigirPersonal } from '@/lib/auth'
import { crearSede } from '@/lib/panel'
import { limpiarTexto } from '@/lib/reglas'

export async function nuevaSede(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const { db } = await exigirPersonal()
  const nombre = limpiarTexto(form.get('nombre'), 80)
  if (nombre.length < 2) return { error: 'Escribí un nombre para la sala, por ejemplo “Guardia Hospital Piñero”.' }
  let id: string
  try {
    id = (await crearSede(db, nombre)).id
  } catch (e) {
    console.error(e)
    return { error: 'No pudimos crear la sala. Probá de nuevo.' }
  }
  redirect(`/panel/${id}`)
}
