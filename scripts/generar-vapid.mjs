// Genera las claves VAPID para Web Push e imprime los comandos para guardarlas en Amplify.
// Uso: node scripts/generar-vapid.mjs   (la clave privada se pasa por stdin, como pide la Amplify skill)
import { generateVAPIDKeys } from 'web-push'
const { publicKey, privateKey } = generateVAPIDKeys()
for (const env of ['preview', 'production']) {
  console.log(`aws amplifygen3 var set VAPID_PUBLIC_KEY ${publicKey} -e ${env}`)
  console.log(`printf %s '${privateKey}' | aws amplifygen3 var set VAPID_PRIVATE_KEY --secret -e ${env}`)
  console.log(`aws amplifygen3 var set VAPID_SUBJECT mailto:tu-correo@ejemplo.com -e ${env}`)
}
