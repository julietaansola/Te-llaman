import 'server-only'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { backendUrl, publishableKey } from './env'

let admin: ReturnType<typeof createClient> | undefined

/**
 * Cliente service_role (firma SigV4, saltea RLS). Solo en el servidor y solo para lo que hace
 * la app en nombre de un paciente que presentó el token secreto de su turno.
 * En el stack local el SDK firma con credenciales de prueba y no llama al proveedor.
 */
export function adminDb() {
  admin ??= createClient(backendUrl(), { awsCredentialsProvider: fromNodeProviderChain() })
  return admin
}

/** Cliente que actúa como la persona del personal que inició sesión: RLS aplica. */
export function userDb(accessToken: string) {
  return createClient(backendUrl(), publishableKey(), {
    webTokenProvider: () => accessToken,
  })
}
