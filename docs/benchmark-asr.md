# ¿Qué llamados reconoce Te llaman a partir del audio?

Este experimento reproduce anuncios ficticios a velocidad real. Vosk recibe únicamente las muestras de audio. La demo aporta las funciones que deciden si el aviso es para la persona y generan el texto de la alerta. La medición termina ahí. No incluye vibración, notificaciones push ni tiempo de reacción de una persona.

Los [resultados iniciales y el detalle de la ejecución](https://github.com/julietaansola/Te-llaman/pull/29) corresponden a un equipo de GitHub Actions.

## Cómo repetirlo

En GitHub Actions, elegí **Benchmark de reconocimiento en español** y ejecutá el flujo manual. La tabla aparece en el resumen. El artefacto `resultados-asr` incluye el informe por evento y el resumen en Markdown. El flujo también se ejecuta al proponer cambios en el motor, el corpus o el benchmark.

En Ubuntu 24.04, desde la raíz del repo, con Node 22.12 o posterior y Python 3.12 con soporte de entornos virtuales:

```bash
sudo apt-get install -y espeak-ng sox curl unzip
python3 -m venv /tmp/te-llaman-asr
source /tmp/te-llaman-asr/bin/activate
python3 -m pip install vosk==0.3.45
bash bench/asr/preparar.sh
export VOSK_MODEL="$PWD/bench/asr/modelos/vosk-model-small-es-0.42"
export ASR_DEVICE=ubuntu-24.04-x64
npm run bench:asr
```

Elegí una etiqueta de equipo sin nombres personales, números de serie ni identificadores privados. El informe registra la etiqueta, arquitectura, CPU y versiones de las herramientas. Guardá la carpeta `bench/asr/salida/` antes de repetir porque la próxima ejecución la reemplaza. El archivo `informe.json` incluye cada decisión y los fragmentos finales transcritos, incluso cuando no se genera una alerta.

La preparación descarga [vosk-model-small-es-0.42](https://alphacephei.com/vosk/models) (Apache 2.0) y verifica el SHA-256 antes de descomprimirlo. La inferencia se puede repetir sin red con el modelo ya preparado. El benchmark usa [eSpeak NG](https://github.com/espeak-ng/espeak-ng) para sintetizar los textos propios del proyecto. No toma audio del micrófono, no guarda las ondas y no incorpora ejecutables ni pesos a la app.

## Protocolo

1. Tomamos los [17 eventos de ficción](../bench/corpus.ts) en orden fijo. Diez corresponden al perfil que espera y siete son distractores. El texto se usa para sintetizar voz. El reconocedor no recibe nombres, perfil, texto original ni listas de palabras.
2. Sintetizamos una vez cada frase con la voz `es-419` a 155 palabras por minuto. SoX atenúa la entrada a la mitad para evitar saturar los picos y remuestrea a 16 kHz, mono. Recortamos los extremos con amplitud menor a 0,001 y normalizamos la voz completa a −28 dBFS RMS. El mismo clip se usa en las tres condiciones.
3. Agregamos 350 ms antes y después. Comparamos voz limpia con ruido rosa determinista a 10 dB y 0 dB de relación señal/ruido (SNR). La semilla base es `0x541a5`. La potencia del ruido se calcula en la ventana de voz. A 0 dB, voz y ruido tienen la misma potencia media. El ruido es el mismo para cada par, solo cambia su nivel.
4. Un proceso mantiene el modelo cargado e inicia un reconocedor sin contexto previo para cada clip. Entregamos PCM de 16 bits en bloques de hasta 100 ms, respetando el reloj de captura. Procesamos cada resultado final de [Vosk](https://github.com/alphacep/vosk-api/blob/master/python/example/test_simple.py), incluido el cierre del clip. Descartamos hipótesis parciales. No sumamos un filtro de energía independiente.
5. Cada fragmento final no vacío pasa por `extraerLlamado`. El primer `MATCH` produce una alerta con `generarAlerta`. Solo entonces se compara la decisión con la etiqueta del evento. Un segundo fragmento no corrige el destino ya anunciado ni duplica el acierto.

## Cómo leer los resultados

Cada fila compara una condición y un equipo. Un mismo anuncio en tres condiciones aporta tres observaciones relacionadas, no tres hablantes distintos.

| Medida | Cálculo |
|---|---|
| Omisiones | Llamados propios sin alerta / llamados propios evaluables. Una transcripción vacía cuenta como ausencia de alerta. |
| Falsas alarmas | Distractores que generaron alerta / distractores evaluables. No es una tasa por hora. |
| Destinos exactos | Aciertos con tipo y número correctos / aciertos con destino de referencia. Un destino ausente también baja este indicador. El llamado sin destino se excluye de esta fracción. |
| Latencia | Tiempo de reloj monotónico desde el inicio programado de la voz hasta crear el texto de la primera alerta. Incluye duración escuchada, procesamiento, intercambio entre procesos y espera de resultado final. Se resumen solo aciertos, con mediana y percentil 95 por rango más próximo. |
| No evaluables | Si se interrumpe la inferencia, se señalan el evento afectado y los pendientes, se excluyen de los denominadores y la ejecución termina con error. Si faltan dependencias o el modelo, la preparación falla antes de medir. |
| Sin denominador | Se muestra «—». En JSON los tiempos ausentes son `null`. |

Los tiempos excluyen la síntesis, la carga del modelo y la inicialización del reconocedor. El fin conocido de cada clip permite forzar el resultado final, algo que en un micrófono continuo dependería de la detección de silencios. El [benchmark anterior](benchmark-salas.md) mide el umbral de energía y la coincidencia con el texto original. Sus latencias no se pueden comparar directamente con estas.

## Alcance

Una sola voz artificial y siete distractores por condición sirven para encontrar errores concretos. No permiten estimar la fiabilidad para otras voces, acentos, altavoces, conversaciones superpuestas, teléfonos ni aeropuertos. Para comparar equipos, conservá corpus, modelo, voz y versiones, registrá cada equipo por separado y repetí las corridas. Una tasa de 0/7 todavía admite errores con otros anuncios.
