// Una autorización del navegador no demuestra que este turno tenga suscripción.
export async function vincularAvisos(
  obtener: () => Promise<PushSubscription | null>,
  guardar: (sub: PushSubscriptionJSON) => Promise<boolean>,
): Promise<'activos' | 'sin-activar' | 'solo-pantalla'> {
  try {
    const sub = await obtener()
    if (!sub || (sub.expirationTime !== null && sub.expirationTime <= Date.now())) return 'sin-activar'
    return await guardar(sub.toJSON()) ? 'activos' : 'solo-pantalla'
  } catch {
    return 'solo-pantalla'
  }
}

export function intentoVigente(valor: unknown, actual: number): boolean {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor > 0 && valor === actual
}
