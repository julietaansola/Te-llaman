/** Siguiente índice de un tablist con flechas, Inicio y Fin. null si la tecla no aplica. */
export function indicePorTecla(actual: number, cantidad: number, tecla: string): number | null {
  if (cantidad <= 0) return null
  if (tecla === 'Home') return 0
  if (tecla === 'End') return cantidad - 1
  if (tecla === 'ArrowRight') return (actual + 1) % cantidad
  if (tecla === 'ArrowLeft') return (actual - 1 + cantidad) % cantidad
  return null
}
