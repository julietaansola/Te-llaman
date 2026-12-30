# Marca de Te llaman App

El numerito es el papelito del turno hecho personaje. El dibujo vive en un solo lugar, `lib/numerito.ts`, y de ahí salen la app, el ícono, la demo y los SVG de `demo/marca/` y `docs/marca/`. Si cambia, corré `npm run marca`.

## Dónde se usa

| Sí | No |
|---|---|
| Interfaz de la app, landing, demo, ícono, cartel con QR y README | `research/` y `demo/research/`: estilos, documentos, instrumentos y bibliografía |

Te llaman Research es una línea de investigación con identidad visual y editorial propia. No lleva la mascota ni esta estética. La demo conserva un enlace discreto a Investigación.

## Qué no decimos

Lo que el estudio todavía está preguntando no se presenta como beneficio del producto. Por ejemplo, que se espera con menos esfuerzo, con menos ansiedad o sin interrumpir la lectura. Los textos cuentan lo que la app hace: muestra el número, cuántas personas hay adelante y a dónde ir.

## Colores

| Color | Valor | Uso |
|---|---|---|
| Tinta | `#17130F` | Texto, líneas y botones |
| Papel | `#FFF9EA` | Fondo |
| Amarillo | `#FFD400` | El llamado y el ícono. Mientras se espera, la pantalla no es amarilla |
| Rojo | `#FF5A36` | Detalles del dibujo. Nunca para texto |

`test/aviso-contraste.test.ts` controla los contrastes en modo claro y oscuro.

## Letra

Gabarito, con licencia [OFL](../app/fuentes/OFL.txt). Se sirve desde la propia app y desde la propia demo, sin pedirla a un tercero.

## Poses

| Pose | Cuándo |
|---|---|
| `leer` | Esperando |
| `correr` | Lo llamaron |
| `saludar` | Ya lo atendieron, landing y cartel |
| `serio` | Ausente, cancelado o página que no existe |
| `cara` | Ícono y encabezado |

El dibujo es siempre decorativo: el número y el destino están también como texto para lectores de pantalla.
