# Benchmark de llamados en una sala ruidosa

Para medir errores de transcripción a partir del audio, consultá el [benchmark con reconocimiento real](benchmark-asr.md).

Set reproducible para medir el pipeline que ya corre en la demo: el VAD por energía (`dbDesdeRms`, umbral −45 dB) y el matcher fonético (`extraerLlamado`). No usa red, no baja modelos y no incluye grabaciones de personas.

**In English.** Reproducible benchmark of the on-device energy VAD and the phonetic matcher. Speech and room noise are synthesized in this repository (MIT). There are no recordings of real people and no personal data. The bundle has no ASR model, so the matcher sees the reference transcript, not a recognition of the noisy waveform.

## Qué se mide

Cada trial es un llamado de ficción, un perfil que espera (nombre y turno) y un SNR.

Una **alerta** es lo que haría vibrar el celular: el VAD acumula al menos 100 ms sobre el umbral dentro de la ventana de voz, y el matcher devuelve `MATCH`.

| Resultado | Cuándo |
|---|---|
| Acierto | El llamado era para ese perfil y hubo alerta |
| Omisión | Era para ese perfil y no hubo alerta |
| Falsa alarma | No era para ese perfil y hubo alerta |
| Rechazo | No era para ese perfil y no hubo alerta |

Además se cuenta en cuántos llamados el VAD ya estaba activo en los 350 ms de ruido que hay antes de la voz. Eso no dispara la alerta por sí solo: sin un `MATCH` el celular no vibra. Sirve para ver cuándo el medidor de la demo marcaría “habla” en el ruido.

La latencia de detección es el tiempo desde el inicio de la voz hasta completar esos 100 ms sobre el umbral. La latencia de cómputo es el reloj de pared de sintetizar, mezclar, medir y matchear un llamado en la máquina que corrió el script. No es un requisito del producto.

## Set

17 llamados en español rioplatense, con nombres inventados. 10 son para el perfil y 7 son distractores parecidos (Juana Pérez frente a Juan Pérez, Martina González frente a Julieta González, Andrea Pereyra frente a Ramón Pereyra, Ana Pérez frente a Ana María López) o ajenos. Los números se dicen en palabras (`catorce`, `veintisiete`, `diez y seis`). Hay una grafía de reconocedor (`Yulieta Gonsales`) marcada como el mismo llamado, no como otra persona.

La lista está en `bench/corpus.ts`. La corrida de CI usa 9 de esos llamados y solo 30 dB y 0 dB.

## Audio y licencias

Todo el audio lo genera `bench/sintesis.ts`, licencia MIT, igual que el resto del repositorio. No hay samples de librerías, ni voces de personas, ni datasets externos.

- Voz: formantes y ráfagas, deterministas, a 16 kHz. No está hecha para que un humano la entienda. El texto de referencia es el del corpus.
- Nivel nominal: RMS de la voz activa a −28 dBFS.
- Ruido de sala: ruido rosa con semilla fija (`0x541a5`), 350 ms antes y 350 ms después de la voz.
- SNR: `10 log10(Pvoz / Pruido)` medido en la ventana de la voz. La mezcla queda en punto flotante, sin recorte.
- Niveles de la corrida completa: 30, 20, 10 y 0 dB.

## Pipeline

Es el código de la demo, sin un modelo de reconocimiento:

1. Frames de 20 ms, salto de 10 ms, las mismas funciones `dbDesdeRms` y `esHabla` (umbral −45 dB).
2. Si en la ventana de voz hay al menos 100 ms sobre el umbral, el texto de referencia entra a `extraerLlamado`.
3. La alerta exige las dos cosas.

No hay pesos de Whisper ni de otro ASR en el bundle. Por eso el ruido no cambia las palabras que ve el matcher: cambia la energía. Un plugin `EdgeAsrPlugin` que transcriba el PCM mezclado se puede enchufar después en el mismo harness; hoy ese paso no existe y no se simula con errores inventados.

## Cómo correrlo

```bash
npm run bench       # 17 llamados × 4 SNR, y la misma tabla con la voz a −55 dBFS
npm run bench:ci    # 9 llamados × 2 SNR. También lo corre el workflow de CI
```

## Resultados

Salida de `npm run bench` en esta máquina (Node.js 22), voz a −28 dBFS. Cero errores del matcher sobre este set: los 10 llamados propios alertaron y los 7 distractores no.

| SNR | Llamados | Aciertos | Omisiones | Falsas alarmas | Rechazos | Recall | Falsa alarma | VAD ya activo en el ruido | Latencia de detección | Latencia de cómputo |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 30 dB | 17 | 10 | 0 | 0 | 7 | 100% | 0% | 0 | 90 ms | 6.2 ms |
| 20 dB | 17 | 10 | 0 | 0 | 7 | 100% | 0% | 7 | 90 ms | 5.4 ms |
| 10 dB | 17 | 10 | 0 | 0 | 7 | 100% | 0% | 17 | 90 ms | 5.4 ms |
| 0 dB | 17 | 10 | 0 | 0 | 7 | 100% | 0% | 17 | 90 ms | 5.3 ms |

La misma corrida con la voz a −55 dBFS. El matcher seguía diciendo `MATCH` en los 10 llamados propios (`motivo` ticket, nombre o los dos), pero el VAD no junta 100 ms sobre −45 dB, así que las 10 son omisiones en todos los SNR. El ruido, a ese nivel, tampoco cruza el umbral.

| SNR | Llamados | Aciertos | Omisiones | Falsas alarmas | Rechazos | Recall | Falsa alarma | VAD ya activo en el ruido | Latencia de detección | Latencia de cómputo |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 30 dB | 17 | 0 | 10 | 0 | 7 | 0% | 0% | 0 | — | 5.7 ms |
| 20 dB | 17 | 0 | 10 | 0 | 7 | 0% | 0% | 0 | — | 5.3 ms |
| 10 dB | 17 | 0 | 10 | 0 | 7 | 0% | 0% | 0 | — | 5.3 ms |
| 0 dB | 17 | 0 | 10 | 0 | 7 | 0% | 0% | 0 | — | 5.3 ms |

La latencia de cómputo es de esa ejecución. La de detección, a −28 dBFS, se repite: 90 ms.

## Limitaciones

La voz sintética no es una sala de espera. No hay habla superpuesta, ni reverberación medida, ni el efecto Lombard, ni un micrófono de celular. El VAD es un umbral absoluto de energía: con la voz a −28 dBFS el ruido fuerte enciende el medidor antes del llamado (7 de 17 a 20 dB, 17 de 17 a 10 dB y a 0 dB) pero no crea alertas falsas, porque la alerta también exige el matcher. Con la voz muy baja, el ruido no “tapa” el llamado: directamente no hay energía suficiente y se omite aunque el texto coincidiría.

Este set no mide errores de un reconocedor. Sustituciones típicas de un ASR ruidoso (un número por otro, un nombre cortado) no están en el audio. Que Juana Pérez no alerte a Juan Pérez es un resultado del matcher sobre el texto limpio, no sobre una transcripción degradada.

## Cómo sumar grabaciones reales

Hace falta consentimiento de quien habla y de la institución, antes de grabar. No uses nombres de pacientes ni de personal. Sirve leer el corpus, o un guion nuevo, con seudónimos.

No subas esos wav al repositorio público ni a GitHub Pages. Dejalos fuera de git, con una licencia explícita de quien grabó (por ejemplo CC BY) escrita al lado del archivo. El harness puede crecer para leer un wav, su texto de referencia y la etiqueta `paraElPerfil`, y pasar el PCM por el mismo `medirClip` y `extraerLlamado`. Si además hay un `EdgeAsrPlugin` local, la transcripción tiene que salir de ese plugin sobre el PCM, sin red, y el texto de referencia queda solo como verdad para contar aciertos.
