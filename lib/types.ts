export type Estado = 'esperando' | 'llamado' | 'atendido' | 'ausente' | 'cancelado'

export interface Sede {
  id: string
  nombre: string
  slug: string
  activa: boolean
  created_at: string
  api_clave_pista?: string | null
  api_clave_creada_at?: string | null
}

/** Un turno tal como lo ve el personal (sin token ni suscripción push). */
export interface TurnoPanel {
  id: string
  numero: number
  alias: string | null
  aviso_visual: boolean
  estado: Estado
  box: string | null
  llamados: number
  creado_at: string
  llamado_at: string | null
  confirmado_at: string | null
  finalizado_at: string | null
}

/** Lo que ve la persona que espera en su celular. */
export interface TurnoPublico {
  numero: number
  estado: Estado
  box: string | null
  llamados: number
  llamado_at: string | null
  confirmado_at: string | null
  delante: number
  /** El día del turno ya pasó y seguía en espera o llamado: no bloquea el número de hoy. */
  vencido: boolean
  sede: { nombre: string; slug: string }
}

export const COLUMNAS_PANEL =
  'id,numero,alias,aviso_visual,estado,box,llamados,creado_at,llamado_at,confirmado_at,finalizado_at'
