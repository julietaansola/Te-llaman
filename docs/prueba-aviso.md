# Cómo probar un aviso en un turno de espera

La prueba está disponible en la app de turnos con Web Push. La demo de voz de GitHub Pages funciona por separado.

## Antes de probar en preview

1. Aplicá la migración `20261229191000_prueba_aviso.sql` antes de actualizar el servidor. Añade la hora de la última reserva de prueba al turno. Si se revierte la app, la columna puede quedar sin uso.
2. Seguí la [guía del piloto](piloto.md) para configurar las claves VAPID. Desplegá el servidor, la interfaz y `/sw.js` juntos en HTTPS. Si ya tenías la página abierta, recargala y comprobá que se haya actualizado el service worker.
3. Usá una sala de ensayo y un turno ficticio. En iPhone, abrí la app desde la pantalla de inicio y verificá que corresponda al número actual. No publiques el enlace del turno ni suscripciones.

## Qué debería pasar

- Mientras esperás, activá los avisos. Elegí **Probar notificación** y mantené la página abierta. Podés bloquear el teléfono. Al volver, usá la misma pestaña.
- **Envío aceptado.** El servidor de notificaciones aceptó la solicitud. Todavía puede faltar la entrega.
- **Prueba recibida.** El navegador recibió el mensaje y el sistema aceptó la solicitud de mostrar la notificación. Los modos de concentración y los ajustes de pantalla pueden ocultarla. La notificación dice que es una prueba y no indica un destino.
- **¿La viste?** Elegí «Sí, vi la prueba» o «No la vi». Esta respuesta queda en la memoria de la página. No se registra en recepción y se pierde al recargar o cerrar la pestaña.
- Si transcurren 30 segundos sin recibo, la pantalla indica que no se pudo comprobar la recepción. Puede llegar un recibo tardío mientras la prueba siga vigente. Un nuevo intento descarta los recibos de intentos anteriores.
- Si hay problemas, mantené la página abierta y consultá la pantalla de la sala o pedí ayuda en recepción. La prueba verifica un intento puntual. Los avisos futuros dependen de la red y del dispositivo.

## Pruebas de aceptación con dos dispositivos

| Escenario | Comprobar |
|---|---|
| Permiso denegado o Web Push sin configurar | Se mantiene la alternativa visual. No se intenta enviar la prueba. |
| Dos pestañas solicitan una prueba del mismo turno | Se permite como máximo una reserva por minuto, incluso si el proveedor falla. El reintento usa otro identificador. |
| Se abrió el turno en otro dispositivo y cambió la vinculación | La prueba no se redirige al dispositivo equivocado. Se ofrece volver a activar los avisos. |
| Prueba con teléfono bloqueado y con modo de concentración | Registrar por separado aceptación, recepción y si la persona vio la notificación. |
| Llamado real durante la prueba | Tiene prioridad la pantalla de destino. La prueba no reemplaza la notificación del llamado ni lo confirma. |
| Final de la prueba | Revisar que sigan iguales el lugar en la fila, los llamados y sus marcas de tiempo. |

La reserva es una actualización condicional en Postgres sobre el turno vigente en espera. Se envía únicamente a la suscripción guardada si corresponde al dispositivo solicitante. Los recibos se relacionan con cada intento por un identificador aleatorio. No se guarda la respuesta personal ni se agregan eventos de prueba a las métricas de atención.
