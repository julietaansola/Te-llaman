// Historial de subtítulos solo en memoria de esta pestaña. No se escribe en el navegador.

export const ESCALAS = [1, 1.15, 1.3, 1.5, 1.7] as const
const TOPE = 12

export interface LineaSub {
  texto: string
  coincide: boolean
  detalle: string
}

export interface EstadoSub {
  pausa: boolean
  escalaIndice: number
  lineas: LineaSub[]
}

export function estadoSubInicial(): EstadoSub {
  return { pausa: false, escalaIndice: 1, lineas: [] }
}

export function escalaDe(estado: EstadoSub): number {
  return ESCALAS[estado.escalaIndice] ?? ESCALAS[1]
}

export function conEscala(estado: EstadoSub, delta: -1 | 1): EstadoSub {
  const escalaIndice = Math.min(ESCALAS.length - 1, Math.max(0, estado.escalaIndice + delta))
  return { ...estado, escalaIndice }
}

export function conPausa(estado: EstadoSub, pausa: boolean): EstadoSub {
  return { ...estado, pausa }
}

export function sinLineas(estado: EstadoSub): EstadoSub {
  return { ...estado, lineas: [] }
}

export function agregarSub(estado: EstadoSub, linea: LineaSub): EstadoSub {
  if (estado.pausa) return estado
  const texto = linea.texto.trim()
  if (!texto) return estado
  return { ...estado, lineas: [...estado.lineas, { ...linea, texto }].slice(-TOPE) }
}
