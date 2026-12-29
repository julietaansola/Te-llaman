"""Un único modelo residente. La entrada contiene únicamente bloques PCM en base64."""
import base64
import json
import sys
from importlib.metadata import version
from pathlib import Path

from vosk import KaldiRecognizer, Model, SetLogLevel

SetLogLevel(-1)
ruta = Path(sys.argv[1])
if not (ruta / "am" / "final.mdl").is_file():
    sys.exit("Falta el modelo local de Vosk. Consultá docs/benchmark-asr.md.")
modelo = Model(str(ruta))
print(json.dumps({"vosk": version("vosk"), "modelo": ruta.name}), flush=True)
for linea in sys.stdin:
    comando = linea.strip()
    if comando == "inicio":
        rec = KaldiRecognizer(modelo, 16000)
        texto = None
    elif comando == "fin":
        texto = json.loads(rec.FinalResult())["text"]
        del rec
    else:
        muestras = base64.b64decode(comando, validate=True)
        texto = json.loads(rec.Result())["text"] if rec.AcceptWaveform(muestras) else None
    print(json.dumps(texto), flush=True)
