# Piloto de turnos con QR

Antes de abrir una sala, probá el flujo con apodos ficticios y dos teléfonos. Conservá la pantalla de turnos y una alternativa presencial durante el piloto. La demo de voz de Pages es experimental e independiente del panel.

## Despliegue

1. Aplicá la migración de confirmación por llamado en preview antes de actualizar la interfaz y la API juntas. La migración se activa para los cambios futuros y conserva los registros históricos.
2. Configurá las dos claves VAPID y el contacto del emisor. Creá las cuentas de recepción, cerrá el registro y ajustá el límite por IP si hay una red compartida.
3. Actualizá las pestañas abiertas durante el cambio de versión. El cliente envía el número de intento en la acción interna de confirmación. Un cliente viejo recibe 409 y debe recargar. La API institucional v1 conserva su formato.
4. En una base de pruebas vacía podés verificar la migración con `psql -f test/confirmacion.sql`. El script revierte su tabla temporal de prueba al terminar.

## Prueba de aceptación

- Sacá un número por QR. Verificá el aviso con la página abierta, con permisos denegados y con el teléfono bloqueado si admite push. En iOS probá también el acceso desde la pantalla de inicio. La vinculación confirma el registro en el servidor. La entrega final depende del sistema operativo y la red.
- Finalizá el turno y sacá otro en el mismo dispositivo. Probá que el segundo reciba su propio aviso. Con la API de registro caída debe aparecer el aviso de pantalla y la opción de reintentar.
- Llamá a Box 1 y confirmá. Volvé a llamar a Box 2. El panel debe esperar la segunda confirmación. Repetí con el teléfono desconectado y confirmá el primer intento al reconectar. Solo una confirmación del segundo intento puede marcarlo como visto.
- Verificá que un turno existente se pueda recuperar por QR aun si se pausó la emisión. Ofrecé ayuda al ver un turno sin confirmar.
- Compará ausencias entre períodos comparables usando atendidos y ausentes como denominador. Informá también número de turnos y tiempo mediano desde el último llamado hasta la confirmación. Una confirmación por sí sola no demuestra que se evitó una ausencia.
