#!/usr/bin/env bash
# Descarga explícita y separada de la inferencia. No se ejecuta desde la demo.
set -euo pipefail
cd "$(dirname "$0")"
archivo=vosk-model-small-es-0.42.zip
mkdir -p modelos
cd modelos
curl --fail --location --retry 2 -o "$archivo" "https://alphacephei.com/vosk/models/$archivo"
echo "09b239888f633ef2f0b4e09736e3d9936acfd810bc65d53fad45261762c6511f  $archivo" | sha256sum -c -
unzip -oq "$archivo"
