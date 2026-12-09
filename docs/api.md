# API de Te llaman

Con la API, el software que ya usa el consultorio (o una automatización, o un botón físico) puede sacar números y llamar a las personas sin abrir el panel. Todo lo que hace la API también se ve en el panel, en vivo.

## Clave

Cada sala tiene su propia clave. Se genera en **Panel → la sala → Conectar con el sistema del consultorio**.

- Se muestra **una sola vez**. Guardala como un secreto: quien la tenga puede llamar en esa sala.
- Generar una nueva invalida la anterior. "Desactivar la clave" corta todo acceso por API.
- Te llaman guarda solo un hash SHA-256 de la clave, nunca la clave.

Mandala en cada pedido:

```
Authorization: Bearer tl_...
Content-Type: application/json
```

La dirección base es `https://TU-DOMINIO/api/v1/salas/{sala}`, donde `{sala}` es el identificador que aparece en el enlace del cartel (`/s/{sala}`). Los ejemplos del panel ya traen tu dirección y tu sala.

Los números de turno se reinician cada día a la medianoche (hora de Argentina por defecto; se cambia con la variable `TE_LLAMAN_TZ`).

## Llamar a la próxima persona

`POST /siguiente`

```json
{ "box": "Box 3" }
```

Respuesta `200`:

```json
{ "ok": true, "numero": 14, "alias": "Ana", "box": "Box 3", "aviso_push": "enviado" }
```

`aviso_push` es `enviado` si la persona activó los avisos en su celular, `apagado` si no (igual se entera en la página abierta), o `error`.

Ideal para un botón físico, un atajo de teclado o un Stream Deck.

## Llamar o cambiar el estado de un número

`POST /turnos/{numero}`

```json
{ "accion": "llamar", "box": "Box 3" }
```

| `accion` | Qué hace |
|---|---|
| `llamar` | Llama a la persona al `box` indicado (obligatorio). Si ya estaba llamada, la vuelve a llamar. |
| `atendido` | La marca como atendida. |
| `ausente` | La marca como "no se presentó". |
| `volver` | La devuelve a la cola (para deshacer un error). |

Respuesta `200`: `{ "ok": true, "numero": 14, "accion": "llamar", "aviso_push": "enviado" }`

## Sacar un número desde recepción

`POST /turnos`

```json
{ "alias": "Ana", "aviso_visual": true }
```

Los dos campos son opcionales. `alias` es un apodo de hasta 40 caracteres (no pongas DNI). `aviso_visual` marca que la persona necesita aviso visual.

Respuesta `201`:

```json
{ "numero": 14, "enlace": "https://TU-DOMINIO/t/aB3..." }
```

El `enlace` es el número personal de esa persona. Mandáselo por WhatsApp o SMS, o imprimilo como QR en su ticket. Es secreto: quien lo tenga ve el estado de ese turno.

## Ver la cola de hoy

`GET /turnos`

```json
{
  "sala": "CAPS 5 Clínica",
  "turnos": [
    { "numero": 14, "estado": "llamado", "box": "Box 3", "alias": "Ana", "aviso_visual": true, "llamados": 1,
      "creado_at": "…", "llamado_at": "…", "confirmado_at": null, "finalizado_at": null }
  ]
}
```

`estado` es uno de `esperando`, `llamado`, `atendido`, `ausente` o `cancelado`. `confirmado_at` se completa cuando la persona toca "Voy en camino".

## Errores

Siempre vienen como `{ "error": "codigo", "mensaje": "explicación en castellano" }`.

| Estado | `error` | Cuándo |
|---|---|---|
| 400 | `falta_box`, `accion_invalida`, `numero_invalido` | Falta un dato o está mal escrito |
| 401 | `falta_clave`, `clave_invalida` | Sin clave, clave de otra sala o clave reemplazada |
| 404 | `no_encontrado`, `cola_vacia` | No hay ese número hoy, o no hay nadie esperando |
| 409 | `estado`, `sala_inactiva`, `tope_dia` | El turno ya terminó, la sala no recibe turnos, o se llegó al máximo de números del día |
| 503 | `servidor` | El servidor no pudo responder: reintentá en unos segundos |

En el plan gratuito de Amplify la base se duerme tras unos minutos sin uso. El primer pedido después de una pausa puede tardar unos segundos: usá un tiempo de espera de 15 segundos o más.

## Ejemplos

**JavaScript**

```js
await fetch('https://TU-DOMINIO/api/v1/salas/caps-5-clinica-o28y/siguiente', {
  method: 'POST',
  headers: { Authorization: `Bearer ${process.env.TE_LLAMAN_CLAVE}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ box: 'Box 3' }),
})
```

**Python**

```python
import os, requests
requests.post(
    "https://TU-DOMINIO/api/v1/salas/caps-5-clinica-o28y/turnos/14",
    headers={"Authorization": f"Bearer {os.environ['TE_LLAMAN_CLAVE']}"},
    json={"accion": "llamar", "box": "Consultorio 2"},
    timeout=15,
)
```

**Sin programar:** en Zapier, Make o n8n, usá el paso "Webhook / HTTP request" con método POST, la dirección de arriba, el encabezado `Authorization` y el cuerpo JSON.
