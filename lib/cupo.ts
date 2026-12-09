import 'server-only'
import { adminDb } from './db'
import { hashClave } from './reglas'
import { limiteTurnosPorIp } from './env'

// Intentos de ingreso por ventana de 15 minutos. Alcanza para equivocarse; frena adivinar la contraseña
// sin dejar el mostrador afuera una hora entera si alguien prueba de más.
const LIMITE_INGRESO_POR_EMAIL = 15
const LIMITE_INGRESO_POR_IP = 30
const VENTANA_INGRESO_MS = 15 * 60 * 1000

function horaUtc(): string {
  return new Date().toISOString().slice(0, 13)
}

function ventanaIngreso(): string {
  return String(Math.floor(Date.now() / VENTANA_INGRESO_MS))
}

/** true si este intento entra en el cupo. Si la tabla no está, deja pasar. */
async function cupoPermite(clave: string, limite: number, reintento = false): Promise<boolean> {
  const db = adminDb()
  const { data, error } = await db.from('cupos').select('n').eq('clave', clave).maybeSingle()
  if (error) throw new Error(error.code)
  const n = data?.n ?? 0
  if (n >= limite) return false
  if (!data) {
    const ins = await db.from('cupos').insert({ clave, n: 1 })
    if (!ins.error) return true
    if (!reintento && (ins.error.code === '23505' || ins.error.code === 'WRITE_CONFLICT')) return cupoPermite(clave, limite, true)
    throw new Error(ins.error.code)
  }
  const upd = await db.from('cupos').update({ n: n + 1 }).eq('clave', clave)
  if (upd.error) throw new Error(upd.error.code)
  return true
}

/** Límite del formulario público. Sin IP identificable no se aplica (queda el tope diario). */
export async function cupoTurnoPorIp(ip: string): Promise<boolean> {
  if (ip === 'desconocida') return true
  try {
    return await cupoPermite(`turno:${await hashClave(ip)}:${horaUtc()}`, limiteTurnosPorIp())
  } catch (e) {
    console.error('cupo turno', e instanceof Error ? e.message : e)
    return true
  }
}

/** Límite de intentos de ingreso, por correo y por IP. */
export async function cupoIngreso(ip: string, email: string): Promise<boolean> {
  try {
    const ventana = ventanaIngreso()
    if (!(await cupoPermite(`ingreso:${await hashClave(email)}:${ventana}`, LIMITE_INGRESO_POR_EMAIL))) return false
    if (ip === 'desconocida') return true
    return await cupoPermite(`ingreso-ip:${await hashClave(ip)}:${ventana}`, LIMITE_INGRESO_POR_IP)
  } catch (e) {
    console.error('cupo ingreso', e instanceof Error ? e.message : e)
    return true
  }
}
