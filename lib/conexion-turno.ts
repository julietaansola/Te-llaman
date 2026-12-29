import type { TurnoPublico } from './types.ts'

const CADA_MS = 3_000
export const LIMITE_CONSULTA_MS = 9_000
const MAX_SIN_ACTUALIZAR_MS = CADA_MS + LIMITE_CONSULTA_MS

export type ConexionTurno = {
  estado: 'verificando' | 'actualizado' | 'demorado'
  ultimaLectura: number | null
}

function esLecturaValida(dato: unknown, anterior: TurnoPublico): dato is TurnoPublico {
  const t = dato as Partial<TurnoPublico> | null
  return t?.numero === anterior.numero && t.sede?.slug === anterior.sede.slug &&
    typeof t.sede?.nombre === 'string' && typeof t.vencido === 'boolean' &&
    typeof t.delante === 'number' && Number.isSafeInteger(t.delante) && t.delante >= 0 &&
    typeof t.llamados === 'number' && Number.isSafeInteger(t.llamados) && t.llamados >= anterior.llamados &&
    (t.llamado_at === null || typeof t.llamado_at === 'string') &&
    (t.confirmado_at === null || typeof t.confirmado_at === 'string') &&
    (t.box === null || typeof t.box === 'string') &&
    !!t.estado && ['esperando', 'llamado', 'ausente', 'atendido', 'cancelado'].includes(t.estado) &&
    (t.estado !== 'llamado' || (!!t.box && t.llamados > 0))
}

/** Una sola lectura en curso. Un push o la vuelta a la pestaña pueden reemplazarla. */
export function vigilarTurno(
  inicial: TurnoPublico,
  leer: (signal: AbortSignal) => Promise<unknown>,
  aplicar: (turno: TurnoPublico) => void,
  informar: (conexion: ConexionTurno) => void,
) {
  const comienzo = Date.now()
  let anterior = inicial
  let ultimaLectura: number | null = null
  let pendiente: AbortController | null = null
  let limite: ReturnType<typeof setTimeout> | undefined
  let cerrado = false

  function cancelarLectura() {
    clearTimeout(limite)
    pendiente?.abort()
    pendiente = null
  }

  function corte() {
    if (cerrado) return
    cancelarLectura()
    informar({ estado: 'demorado', ultimaLectura })
  }

  async function actualizar() {
    if (cerrado) return
    cancelarLectura()
    const inicio = Date.now()
    // Los navegadores pueden suspender los temporizadores con la pantalla bloqueada.
    if (inicio - (ultimaLectura ?? comienzo) >= MAX_SIN_ACTUALIZAR_MS) {
      informar({ estado: 'demorado', ultimaLectura })
    }
    const pedido = new AbortController()
    pendiente = pedido
    limite = setTimeout(corte, LIMITE_CONSULTA_MS)
    let dato: unknown
    try {
      dato = await leer(pedido.signal)
    } catch {
      if (!pedido.signal.aborted) corte()
      return
    }
    if (pedido.signal.aborted) return
    const ahora = Date.now()
    if (ahora - inicio >= LIMITE_CONSULTA_MS || !esLecturaValida(dato, anterior)) {
      corte()
      return
    }
    clearTimeout(limite)
    pendiente = null
    anterior = dato
    ultimaLectura = ahora
    informar({ estado: 'actualizado', ultimaLectura })
    aplicar(dato)
  }

  const intervalo = setInterval(() => {
    if (!pendiente) void actualizar()
    else if (Date.now() - (ultimaLectura ?? comienzo) >= MAX_SIN_ACTUALIZAR_MS) {
      informar({ estado: 'demorado', ultimaLectura })
    }
  }, CADA_MS)

  function detener() {
    cerrado = true
    clearInterval(intervalo)
    cancelarLectura()
  }

  return { actualizar, corte, detener }
}
