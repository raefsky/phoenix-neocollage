# I modelli dell'occhio

Phoenix NeoCollage guarda le foto con piccoli modelli di intelligenza artificiale che girano sul computer, nel motore scritto in `motore/motore.js`. Le foto non escono mai dal computer.

| File | Che cosa fa | Da dove viene | Licenza |
|---|---|---|---|
| `efficientnet-lite0` | Dice che cosa mostra la foto, fra 1000 categorie (nomi in inglese) | EfficientNet-Lite0, nella versione distribuita da MediaPipe: `storage.googleapis.com/mediapipe-models/image_classifier/efficientnet_lite0/float32/latest/efficientnet_lite0.tflite` | Apache 2.0, in `licenze/apache-2.0.txt` |
| `efficientdet-lite0` | Trova persone, animali e oggetti, fra 80 categorie, con il riquadro di ciascuno | EfficientDet-Lite0, nella versione distribuita da MediaPipe: `storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float32/latest/efficientdet_lite0.tflite` | Apache 2.0, in `licenze/apache-2.0.txt` |

Il file originale si trasforma nel formato del motore con:

```
python3 strumenti/converti-tflite.py efficientnet_lite0.tflite modelli/efficientnet-lite0
python3 strumenti/converti-tflite.py efficientdet_lite0.tflite modelli/efficientdet-lite0 --teste
```

Serve Python con i pacchetti `tflite` e `numpy`. I pesi si salvano a 16 bit, per pesare la metà.

Non si usa la libreria di MediaPipe: manda dati di utilizzo a un server, e Phoenix non manda niente a nessuno.
