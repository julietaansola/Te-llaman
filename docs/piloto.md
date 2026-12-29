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

## Conexión durante la espera

Usá la app de turnos de preview, no la demo estática de voz. La hora corresponde al momento local en que el celular recibió la última respuesta válida del turno. No acredita que se haya entregado una notificación. La app consulta cada 3 segundos mientras el navegador lo permite y evita acumular lecturas. Cada consulta vence a los 9 segundos. Si se reinician varias consultas, una comprobación adicional detecta 12 segundos sin datos nuevos. Estos tiempos son parámetros iniciales del piloto. Al suspender una pestaña, el navegador también puede suspender sus temporizadores.

| Ensayo con datos ficticios | Resultado esperado |
|---|---|
| Abrir el enlace y demorar la primera respuesta | Aparece «Verificando tu turno…». La hora se muestra recién con una lectura válida. |
| Cortar la red mientras se espera o hacer que la API devuelva un error | Se conserva el último dato, con advertencia, alternativa presencial y reintento. La hora se mantiene. |
| Dejar una consulta sin respuesta con la página activa | Al vencer el plazo se interrumpe la consulta. La app sigue intentando automáticamente. |
| Bloquear el celular, volver tras un minuto y demorar la respuesta | Al volver se advierte que los datos anteriores pueden haber cambiado. Recuperar la red por sí solo no borra el aviso. |
| Cortar la red con la alerta de Box 1 abierta. Llamar a Box 2 desde recepción y reconectar | La advertencia se ve dentro de la alerta. El nuevo llamado indica Box 2 y requiere su propia confirmación. |
| Usar lector de pantalla y tamaño de letra grande | Verificar que la hora no se anuncie en cada consulta, que se anuncie el nuevo destino y que los botones sigan accesibles. |

Si la confirmación demora más de 9 segundos, se permite reintentar y se consulta el estado del turno. Comprobar el destino antes de repetir. Si persiste el problema, usar la pantalla de la sala o pedir asistencia en recepción.
