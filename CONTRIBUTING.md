# Contribuir

Issues y pull requests son bienvenidos. La interfaz que ya está en español se mantiene en español de Argentina.

**In English.** Issues and pull requests are welcome. UI copy that is already in Spanish stays in Argentine Spanish. The demo must not gain a network call.

## Privacidad de la demo

`demo/` se publica en GitHub Pages y es lo que revisa alguien que no despliega la app.

- No agregar `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource` ni telemetría.
- No aflojar `connect-src 'none'` en `demo/index.html`.
- Web Speech solo si el navegador expone `processLocally`. Si no, el micrófono se queda en el medidor de voz.
- El audio del micrófono se mide en un `AnalyserNode` y se descarta. No se graba ni se sube.
- Un motor tipo Whisper entra como plugin en el dispositivo, sin pesos en el bundle y sin bajarlos de un tercero.

## Desarrollo

Hace falta Node.js 22.12 o posterior. La app Next.js, además, necesita Docker o Finch para la base local.

```bash
npm ci
npm test
npm run typecheck
npm run demo:build
```

La demo queda en `demo/dist`. CSS y JS son relativos (`./demo.css`, `./app.js`) para funcionar bajo `/Te-llaman/` en GitHub Pages.

Los cambios de esquema van en un archivo nuevo de `migrations/`. No se edita una migración ya aplicada.

## Marca

La identidad del numerito es de Te llaman App: `app/`, la demo y sus recursos. No se usa en `research/` ni en `demo/research/`. Los colores, la letra y los límites están en [docs/marca.md](docs/marca.md).

## Pull requests

Un cambio coherente por PR, con qué cambia, por qué, y cómo se probó. Las pruebas del matcher y de las reglas viven en `test/`.

## Qué no entra

Modelos en la nube, analytics, y claves o tokens en el repositorio. WhatsApp, SMS y Lengua de Señas Argentina están en el mapa, no en este código.
