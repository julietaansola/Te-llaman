# Te llaman 📳

**Demo en vivo / live demo: [https://julietaansola.github.io/Te-llaman/](https://julietaansola.github.io/Te-llaman/)**

IA soberana en el navegador, para quien revisa el proyecto y para una guardia que todavía llama por altavoz. Detección de voz, matcher fonético rioplatense y alerta de lectura fácil, con **0 bytes de audio** saliendo del dispositivo. En español y en inglés, sin instalar nada y sin clave de API.

Sovereign on-device AI for an accessible waiting room: voice activity, a Rioplatense phonetic matcher and an easy-read alert. **0 bytes of audio** leave the device. Spanish and English, no install, no API key.

**Aviso de turno accesible para salas de espera.** La persona escanea un QR al llegar y saca su número desde el celular. Cuando la llaman, el celular **vibra, la pantalla destella y muestra en grande a dónde ir** ("Andá a Box 3"). El personal llama desde un panel web o desde el sistema que ya usa. No hace falta hardware, ni instalar una app, ni crear cuenta para quien espera.

Es software libre (licencia MIT): cualquier guardia, CAPS, hospital, oficina pública, banco o consultorio puede instalarlo gratis, usarlo y modificarlo.

> **In English.** *Te llaman* ("they're calling you") is a free, open-source, accessible queue-call web app for waiting rooms that still call people out loud. People with hearing loss, older adults and anyone in a noisy room miss their turn. Patients scan a QR code and get a number. When staff call them, their phone vibrates, flashes and shows "Go to Box 3" in huge type. Staff use a web panel or an HTTP API from their existing software. It runs for USD 0/month on AWS Amplify's free plan.

## Por qué existe

En muchas guardias, CAPS, oficinas y bancos todavía se llama por voz o por altavoz. Quien no oye bien puede perder su turno estando en la sala. En 2017, en un hospital de Almería, España, un hombre sordo [esperó más de seis horas y media y se fue sin atención](https://www.diariodecuyo.com.ar/enlasredes/Es-sordo-y-espero-7-horas-en-Urgencias-porque-lo-llamaron-por-los-altavoces-20170803-0042.html): lo llamaron por altavoz, aunque había avisado que era sordo.

Los turneros comerciales necesitan pantallas y tótems, cuestan dinero y no están pensados para la accesibilidad.

### Qué dice la evidencia

| Dato | Fuente |
|---|---|
| **1 de cada 7** (14%, 84 de 599) perdió una consulta médica porque no se enteró de que lo llamaban en la sala de espera. | Encuesta a personas con pérdida auditiva, Reino Unido, 2012 [1] |
| **Más del 90%** tiene dificultad, a veces o seguido, para oír su nombre en la sala de espera. Los autores proponen avisos visuales o táctiles, como una alarma que vibra. | Encuesta a 1.581 personas con pérdida auditiva, Estados Unidos, publicada en 2018 [2] |
| **Unas 743.000 personas** tienen dificultad para oír en Argentina. Es el 20,8% de los 3.571.983 habitantes con alguna dificultad. | INDEC, 2018. Población de 6 años y más en localidades urbanas de 5.000 habitantes o más. El total es un cálculo propio con esos dos datos [3] |
| **Más de 1.500 millones** de personas en el mundo tienen algún grado de pérdida auditiva. | OPS/OMS [4] |

**Límites.** Las encuestas [1] y [2] se hicieron con voluntarios de organizaciones de personas con pérdida auditiva, así que no representan a toda la población, y ninguna es de Argentina. Muestran que el problema existe, no que Te llaman lo resuelva. Eso se mide en cada sala, como explica la [guía del piloto](docs/piloto.md).

1. Ringham, L. [*Access all areas?*](https://rnid.org.uk/wp-content/uploads/2020/10/Access-all-areas_Full-Repot_FINAL.pdf) Action on Hearing Loss (hoy RNID), encuesta de abril de 2012, tabla 8, p. 18.
2. Stevens, M. N., Dubno, J. R., Wallhagen, M. I. y Tucci, D. L. [*Communication and Healthcare: Self-Reports of People with Hearing Loss in Primary Care Settings*](https://pmc.ncbi.nlm.nih.gov/articles/PMC8110317). Clinical Gerontologist, 42(5), 485-494. DOI: [10.1080/07317115.2018.1453908](https://doi.org/10.1080/07317115.2018.1453908).
3. INDEC. [*Estudio Nacional sobre el Perfil de las Personas con Discapacidad. Resultados definitivos 2018*](https://ipiec.tierradelfuego.gob.ar/wp-content/uploads/2021/06/Estudio-Nacional-sobre-el-Perfil-de-las-Personas-con-Discapacidad.-Resultados-definitivos-2018.pdf), pp. 35 y 53. Incluye a quienes usan audífono o implante coclear.
4. OPS/OMS. [*Salud auditiva*](https://www.paho.org/es/temas/salud-auditiva).

## Qué hace

| Quien espera (sin cuenta) | El personal |
|---|---|
| Escanea el QR y saca número, con apodo opcional | Crea su sala y obtiene un cartel imprimible con el QR |
| Puede marcar "tengo dificultades para escuchar" | Ve la cola en vivo y quién necesita aviso visual |
| Ve cuántas personas tiene adelante | Llama "al siguiente" a un box, vuelve a llamar, marca atendido o ausente |
| Al ser llamada: vibración, destello amarillo y negro, pitido opcional y "Andá a Box 3" | Ve si la persona confirmó que vio el aviso, y cuánto tardó |
| Recibe una notificación aunque tenga el celular bloqueado | Ve las métricas del día: % que no se presentó, tiempo hasta ver el aviso, espera |
| Toca "Voy en camino" para confirmar | Puede poner una pantalla en la sala (solo número y box, nunca nombres) |
| | Conecta el software del consultorio con la [API](docs/api.md) |

**Para medir el impacto**, la app registra cuándo se llama a cada persona y cuándo confirma que vio el aviso. Así cada sala compara el **% de turnos perdidos** y el **tiempo de respuesta al llamado** antes y después de usarla.

## Conectarlo con el sistema que ya usan

No hace falta reemplazar el software del consultorio. Hay tres formas de usarlo, de menor a mayor integración:

1. **Al lado del sistema actual.** Dejan el panel abierto en otra pestaña o en una tablet del mostrador. Cuando hacen pasar a alguien en su sistema, tocan "Llamar" en Te llaman.
2. **Con la API.** En el panel, cada sala genera una clave. Con ella, el sistema del consultorio (o Zapier, Make, n8n, un botón físico) puede sacar números y llamar con un solo pedido HTTP:

   ```bash
   curl -X POST https://TU-DOMINIO/api/v1/salas/TU-SALA/siguiente \
     -H "Authorization: Bearer tl_TU_CLAVE" -H "Content-Type: application/json" \
     -d '{"box": "Box 3"}'
   ```

   La referencia completa está en [docs/api.md](docs/api.md).
3. **Desde recepción.** Cuando recepción marca a alguien como presente, su sistema llama a `POST /turnos` y recibe el enlace personal de esa persona, para mandárselo por WhatsApp o SMS o imprimirlo como QR.

## Instalarlo en tu institución

Lo más simple es desplegarlo en **AWS Amplify**, que en el plan Basic cuesta USD 0 por mes e incluye el hosting, la base de datos Postgres y el ingreso del personal.

Vas a necesitar:

- Una cuenta de AWS (pide tarjeta para registrarse, pero el plan Basic no cobra).
- En tu computadora: [Node.js 22.12 o posterior](https://nodejs.org/) y [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) 2.43 o posterior, que trae el comando `aws amplifygen3`.

Pasos:

```bash
git clone https://github.com/julietaansola/te-llaman.git
cd te-llaman
npm ci

aws configure                    # o `aws sso login`: tus credenciales de AWS
aws amplifygen3 app list         # verifica que las credenciales funcionen
aws amplifygen3 deploy           # crea la app, la base y el ingreso en "preview"
```

La primera vez, el despliegue puede quedar unos minutos en `Queued` mientras se crea la base. Al terminar, la línea `Visit:` te da la dirección pública. Entrá, tocá **Panel del personal → Crear cuenta**, creá tu sala e imprimí el cartel.

**Activar las notificaciones push** (recomendado, para que el aviso llegue con el celular bloqueado):

```bash
node scripts/generar-vapid.mjs   # imprime los comandos para guardar las claves en Amplify
# ejecutá los comandos que imprimió, y después:
aws amplifygen3 deploy
```

**Pasar a producción**, cuando lo hayas probado en preview: `aws amplifygen3 deploy -e production`.

**Mantenerlo despierto.** En el plan gratuito, la base se duerme tras unos minutos sin uso (despierta sola en segundos) y se pausa tras 7 días sin tráfico. Si tu sala no abre todos los días, el workflow `.github/workflows/mantener-activo.yml` le hace un ping diario: en tu copia del repositorio, creá la variable `TE_LLAMAN_URL` con la dirección pública.

### Variables opcionales

| Variable | Para qué |
|---|---|
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Notificaciones push. Sin ellas, el aviso llega solo con la página abierta. |
| `TE_LLAMAN_TZ` | Zona horaria con la que se reinician los números cada día. Por defecto `America/Argentina/Buenos_Aires`. |
| `TE_LLAMAN_URL` | Dirección pública fija, si usás un dominio propio. También la usa el cartel con el QR. |
| `TE_LLAMAN_CODIGO_REGISTRO` | Alta de personal. Vacío: cualquiera puede crear una cuenta. `cerrado`: no se crean cuentas nuevas (el ingreso sigue abierto). Cualquier otro valor: hay que escribir ese código en “Crear cuenta”. No uses la palabra `cerrado` como código. |
| `TE_LLAMAN_LIMITE_IP` | Máximo de números por hora desde la misma IP en el formulario del QR. Por defecto 8. Si toda la sala comparte un WiFi, subilo (por ejemplo 60). |
| `TE_LLAMAN_TOPE_DIA` | Máximo de números por sala y por día, en el QR, el mostrador y la API. Por defecto 500. |

Cuando la cuenta del mostrador ya existe, cerrá el alta y volvé a desplegar:

```bash
aws amplifygen3 var set TE_LLAMAN_CODIGO_REGISTRO cerrado -e production
aws amplifygen3 deploy -e production
```

El ejemplo de todas las variables está en `.env.example`. En el panel, **Pausar la sala** corta los números nuevos y **Dar número en mostrador** anota uno para quien no tiene celular.

## Costo

| Componente | Por mes |
|---|---|
| Amplify Hosting, Postgres y ingreso del personal (plan Basic) | USD 0 |
| Web Push de los navegadores (Google, Apple, Mozilla, Microsoft) | USD 0 |
| Pantallas, tótems o SMS | No se usan |
| **Total** | **USD 0** |

El plan Basic no cobra excedentes: si una institución muy grande superara sus límites, el sitio deja de responder hasta el mes siguiente. En ese caso conviene un plan de tarifa fija, desde USD 20 por mes.

## Accesibilidad

Diseñado con WCAG 2.2 AA como piso.

- Aviso por varios sentidos: visual, vibración, notificación del sistema y sonido opcional.
- El destello alterna una vez por segundo, debajo del umbral de 3 por segundo de WCAG 2.3.1, y se puede apagar.
- Letra base de 18 px, números gigantes, contraste alto y modo oscuro automático.
- Botones de 52 px o más, foco visible, enlace "Saltar al contenido" y anuncios para lectores de pantalla.
- La pantalla queda encendida mientras se espera, si el navegador lo permite.
- No pide nombre real, DNI ni teléfono a quien espera.

**En iPhone**, las notificaciones push solo funcionan si la persona agrega Te llaman a la pantalla de inicio. La app se lo explica en pantalla. Si no lo hace, igual recibe el aviso con la página abierta.

## Demo: IA soberana en el dispositivo

Sitio estático en `demo/`, aparte de la app Next.js. No comparte rutas con Amplify y no toca Postgres. Se publica en GitHub Pages.

### Español

El audio, si se prende el micrófono, entra a un `AnalyserNode` de la Web Audio API. Cada frame se mide (energía en dB, umbral −45 dB) y se descarta. No hay grabación, no hay archivo y no hay `fetch`. La política `connect-src 'none'` le impide a la página abrir cualquier conexión.

El texto —del simulador, o del reconocimiento del navegador solo si existe `processLocally`— pasa por un motor en TypeScript, probado en `test/edge-ia.test.ts`:

1. Números hablados: `catorce` → 14, `veintiuno` → 21, `ciento cuatro` → 104, `a catorce` → A-14.
2. Clave fonética rioplatense (seseo, yeísmo, b/v, j/y) y distancia de Levenshtein. Así `Yulieta Gonsales` coincide con `Julieta González`, y `Bocs` con `Box`.
3. Destino: consultorio, box, ventanilla, piso o guardia, con su número.
4. Decisión `MATCH` o `IGNORED`. Un llamado a otra persona no hace vibrar el celular.
5. Alerta de lectura fácil, determinista, en español claro, español, inglés y portugués.

```mermaid
flowchart TD
  mic[Micrófono] --> vad[VAD en el dispositivo]
  vad --> drop[Cada frame se mide y se descarta]
  sim[Simulador] --> texto[Texto en el dispositivo]
  asr["Web Speech, solo si existe processLocally"] --> texto
  texto --> match[Números, fonética rioplatense, destino]
  match --> decision{MATCH}
  decision -->|sí| alerta[Vibración y pantalla]
  decision -->|no| silencio[El celular sigue en silencio]
```

Whisper en WASM/WebGPU está descrito como plugin (`EdgeAsrPlugin`, modelo ONNX local, por ejemplo `@huggingface/transformers` en WebGPU). No viaja en el bundle: la página tiene que abrir al instante y no bajar pesos de un tercero. El audio de ese plugin se copiaría a memoria WASM y se borraría al terminar.

El benchmark de llamados con ruido de sala generado (sin grabaciones de personas) está en [docs/benchmark-salas.md](docs/benchmark-salas.md).

### English

Static site in `demo/`, separate from the Next.js app. It does not share routes with Amplify and it does not touch Postgres.

If the microphone is on, audio goes to a Web Audio `AnalyserNode`. Each frame is measured (energy in dB, threshold −45 dB) and discarded. Nothing is recorded, nothing is stored, nothing is fetched. `Content-Security-Policy: connect-src 'none'` means the page cannot open a connection.

Text —from the built-in room simulator, or from the browser recognizer only when `processLocally` exists— goes through a TypeScript engine tested in `test/edge-ia.test.ts`: spoken numbers, a Rioplatense phonetic key plus Levenshtein similarity, destination extraction, a `MATCH` / `IGNORED` decision, and a deterministic easy-read alert in plain Spanish, Spanish, English and Portuguese. A call for someone else stays quiet.

Whisper on WASM/WebGPU is a documented `EdgeAsrPlugin` (local ONNX weights, for example `@huggingface/transformers` on WebGPU). It is not bundled, so the first load stays small and no third party ships a model with the page.

### Activar GitHub Pages / enable GitHub Pages

Después de mergear a `main` / after merging to `main`:

1. Settings → Pages → Build and deployment → Source: **GitHub Actions**.
2. `.github/workflows/pages.yml` corre `npm run demo:build` en cada push a `main` y publica `demo/dist`.
3. La URL es [https://julietaansola.github.io/Te-llaman/](https://julietaansola.github.io/Te-llaman/). CSS y JS son relativos (`./demo.css`, `./app.js`) para resolverse bajo `/Te-llaman/`.

En local: `npm run demo:build` y servir la carpeta `demo/dist`.

## Cómo está hecho

- **Next.js 16** desplegado en **AWS Amplify Gen 3**, con su Postgres administrado y su ingreso integrado (Better Auth).
- **El navegador solo habla con la app.** Todo acceso a datos pasa por el servidor de Next.js, con una política de seguridad de contenido estricta.
- **Seguridad por filas (RLS).** El panel consulta la base con el JWT de cada persona del personal, así que Postgres garantiza que solo vea sus salas. Con permisos por columna, tampoco puede leer los tokens ni las suscripciones push de los pacientes.
- **Pacientes sin cuenta.** Cada número tiene un token aleatorio de 192 bits. El servidor actúa en su nombre con una credencial firmada (SigV4) que nunca llega al navegador.
- **Sin WebSockets.** El aviso viaja por Web Push y, como respaldo, el celular consulta el estado cada 3 segundos.
- **API por sala.** Claves `tl_…` de 256 bits; solo se guarda su hash SHA-256.

```
demo/                demo estática de IA en el dispositivo (GitHub Pages)
  src/engine/        números hablados, fonética rioplatense, alerta de lectura fácil
  src/               interfaz, VAD del micrófono y sala QR simulada
.github/workflows/pages.yml   publica demo/dist
app/                 páginas y rutas /api
  s/[slug]/          sacar número (lo que abre el QR) y pantalla de la sala
  t/[token]/         el número de la persona, con el aviso
  panel/             panel del personal: cola, cartel con QR, clave de API
  api/v1/            API para sistemas externos
lib/                 acceso a datos, sesión, Web Push y reglas
migrations/          esquema SQL, permisos y políticas RLS
docs/api.md          referencia de la API
public/sw.js         service worker de las notificaciones
test/                pruebas de las reglas
```

## Desarrollar

Necesitás además Docker (o Finch) para la base local.

```bash
npm ci
aws amplifygen3 local run    # base, ingreso y `next dev` en tu máquina, sin cuenta de AWS
npm test                     # pruebas de las reglas
npm run typecheck
```

Los cambios de esquema van en un archivo nuevo de `migrations/` (`aws amplifygen3 local migration create --description "..."`): nunca se edita una migración ya aplicada.

## Limitaciones

El matcher es una heurística, no un producto médico. Nombres parecidos, diminutivos y una letra de serie que no se pronunció pueden coincidir o dejar pasar un llamado. Si el nombre completo coincide y el número no, la demo trata el número como un error del reconocedor y avisa igual. Un turno sin letra puede coincidir con el mismo número oído con letra.

La demo no baja Whisper. El micrófono solo transcribe si el navegador expone `processLocally`; si no, muestra el nivel de voz y no enciende un motor que podría subir audio. `connect-src 'none'` impide conexiones, no impide que la persona siga un enlace a GitHub.

En iPhone, el push con la pantalla bloqueada exige agregar el sitio a la pantalla de inicio. No hay Lengua de Señas Argentina. La demo de GitHub Pages no habla con la app Next.js ni con Postgres.

**In English.** The matcher is a heuristic, not a medical device. Similar names, diminutives, and a series letter that was not spoken can false-match or miss a call. A full-name match with a different spoken number is treated as a recognizer error and still alerts. The demo does not download Whisper. The microphone transcribes only when the browser exposes `processLocally`; otherwise it shows the level and leaves any engine that might upload audio switched off. `connect-src 'none'` blocks connections; it does not block a person from following the GitHub link. On iPhone, lock-screen push requires Add to Home Screen. There is no Argentine Sign Language yet. The GitHub Pages demo does not talk to the Next.js app or to Postgres.

## Contribuir

Se aceptan issues y pull requests. El detalle de cómo correr las pruebas y qué no puede entrar en la demo está en [CONTRIBUTING.md](CONTRIBUTING.md). Ideas que harían falta: aviso por WhatsApp o SMS para quien no tiene datos móviles, extensiones de navegador para sistemas de turnos web, y una versión con Lengua de Señas Argentina.

## Licencia

[MIT](LICENSE). Podés usarlo, modificarlo y distribuirlo libremente, también con fines comerciales, manteniendo el aviso de licencia.
