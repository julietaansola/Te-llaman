// Llamados de ficción en español rioplatense. No hay personas reales ni datos personales.
// Cada ítem dice si el llamado es para quien tiene el celular (paraElPerfil).

import type { PerfilPaciente } from '../demo/src/engine/extraer.ts'

export interface PerfilBench extends PerfilPaciente {
  id: string
}

export interface LlamadoBench {
  id: string
  texto: string
  perfil: PerfilBench
  /** Verdad de referencia: el personal está llamando a esta persona. */
  paraElPerfil: boolean
  /** Entra en la corrida chica de CI. */
  ci: boolean
}

export const PERFILES = {
  julieta: { id: 'julieta', ticket: '14', nombre: 'Julieta González' },
  ramon: { id: 'ramon', ticket: '27', nombre: 'Ramón Pereyra' },
  ana: { id: 'ana', ticket: '8', nombre: 'Ana María López' },
  juan: { id: 'juan', ticket: '3', nombre: 'Juan Pérez' },
  carmen: { id: 'carmen', ticket: '16', nombre: 'María del Carmen Suárez' },
} as const satisfies Record<string, PerfilBench>

const p = PERFILES

export const LLAMADOS: LlamadoBench[] = [
  { id: 'j-turno', texto: 'Turno catorce, pasar al consultorio tres', perfil: p.julieta, paraElPerfil: true, ci: true },
  { id: 'j-fonetica', texto: 'Yulieta Gonsales, box dos por favor', perfil: p.julieta, paraElPerfil: true, ci: true },
  { id: 'j-preposicion', texto: 'Llamando a catorce', perfil: p.julieta, paraElPerfil: true, ci: false },
  { id: 'j-ajena', texto: 'María López, número ocho, ventanilla uno', perfil: p.julieta, paraElPerfil: false, ci: true },
  { id: 'j-martina', texto: 'Martina González, turno cuarenta, consultorio dos', perfil: p.julieta, paraElPerfil: false, ci: true },
  { id: 'r-turno', texto: 'Turno veintisiete, Ramón Pereyra, ventanilla cuatro', perfil: p.ramon, paraElPerfil: true, ci: true },
  { id: 'r-sin-tilde', texto: 'Ramon Pereyra, box tres por favor', perfil: p.ramon, paraElPerfil: true, ci: false },
  { id: 'r-andrea', texto: 'Andrea Pereyra, turno once, box dos', perfil: p.ramon, paraElPerfil: false, ci: true },
  { id: 'a-turno', texto: 'Turno ocho, Ana María López, consultorio uno', perfil: p.ana, paraElPerfil: true, ci: true },
  { id: 'a-sin-tilde', texto: 'Ana Maria Lopez, piso dos', perfil: p.ana, paraElPerfil: true, ci: false },
  { id: 'a-ana-perez', texto: 'Ana Pérez, turno quince, ventanilla tres', perfil: p.ana, paraElPerfil: false, ci: false },
  { id: 'u-turno', texto: 'Juan Pérez, turno tres, guardia', perfil: p.juan, paraElPerfil: true, ci: true },
  { id: 'u-solo-numero', texto: 'Turno tres, pasar al box uno', perfil: p.juan, paraElPerfil: true, ci: false },
  { id: 'u-juana', texto: 'Juana Pérez, turno nueve, box uno', perfil: p.juan, paraElPerfil: false, ci: true },
  { id: 'u-juan-carlos', texto: 'Juan Carlos Pérez, turno treinta, consultorio cuatro', perfil: p.juan, paraElPerfil: false, ci: false },
  { id: 'c-dieciseis', texto: 'Turno diez y seis, María del Carmen, box cinco', perfil: p.carmen, paraElPerfil: true, ci: false },
  { id: 'c-ajeno', texto: 'Turno cuarenta y dos, pasar al piso dos', perfil: p.carmen, paraElPerfil: false, ci: false },
]

export const SNR_COMPLETO = [30, 20, 10, 0] as const
export const SNR_CI = [30, 0] as const

export function corpusDe(ci: boolean): LlamadoBench[] {
  return ci ? LLAMADOS.filter((l) => l.ci) : LLAMADOS
}
