#!/usr/bin/env python3
"""Trasforma un modello TFLite (float32) nel formato del motore di Phoenix:
un file .json con i passi e un file .bin con i pesi (float32, little endian).

Uso:  python3 strumenti/converti-tflite.py modello.tflite modelli/nome [--teste]

I pesi si salvano a 16 bit, per pesare la metà; il motore li riporta a 32.

Il motore conosce solo i passi che servono ai modelli scelti: convoluzione,
convoluzione per canale, somma, massimo e media su finestre, ingrandimento
al vicino, strato pieno. I tensori stanno in ordine canale, riga, colonna.
Con --teste il modello si ferma prima dei RESHAPE finali: le uscite sono le
convoluzioni che li alimentano (per i rivelatori, che si decodificano in JS).
Serve il pacchetto Python `tflite` (pip install tflite).
"""
import json, math, sys, zipfile, io
import numpy as np
import tflite
from tflite.BuiltinOperator import BuiltinOperator as BO
from tflite.BuiltinOptions import BuiltinOptions as BOpt
from tflite.Padding import Padding
from tflite.ActivationFunctionType import ActivationFunctionType as AF

NOMI = {v: k for k, v in BO.__dict__.items() if not k.startswith('_')}
ATTIVA = {AF.NONE: '', AF.RELU: 'relu', AF.RELU6: 'relu6'}


def main():
    sorgente, meta = sys.argv[1], sys.argv[2]
    solo_teste = '--teste' in sys.argv
    buf = open(sorgente, 'rb').read()
    m = tflite.Model.GetRootAsModel(buf, 0)
    g = m.Subgraphs(0)

    def tensore(i):
        return g.Tensors(i)

    def forma(i):
        return [int(v) for v in tensore(i).ShapeAsNumpy()]

    def dati(i):
        t = tensore(i)
        b = m.Buffers(t.Buffer()).DataAsNumpy()
        if not isinstance(b, np.ndarray) or b.size == 0:
            raise SystemExit(f'tensore {i} senza dati')
        if t.Type() != 0:
            raise SystemExit(f'tensore {i}: serve un modello float32')
        return np.frombuffer(b.tobytes(), dtype='<f4').reshape(forma(i))

    pesi, posti = [], {}

    def metti(chiave, arr):
        if chiave in posti:
            return posti[chiave]
        inizio = sum(a.size for a in pesi)
        a = np.ascontiguousarray(arr, dtype='<f4').reshape(-1)
        pesi.append(a)
        posti[chiave] = [inizio, int(a.size)]
        return posti[chiave]

    def nome(i):
        return 't' + str(i)

    def opzioni(op, classe):
        o = classe()
        tab = op.BuiltinOptions()
        o.Init(tab.Bytes, tab.Pos)
        return o

    def imbottitura(pad, hi, wi, k, s, kh=None):
        kh = kh or k
        if pad == Padding.VALID:
            return 0, 0, (hi - kh) // s + 1, (wi - k) // s + 1
        ho, wo = math.ceil(hi / s), math.ceil(wi / s)
        pt = max((ho - 1) * s + kh - hi, 0) // 2
        pl = max((wo - 1) * s + k - wi, 0) // 2
        return pt, pl, ho, wo

    passi, teste = [], {}
    ingresso = g.Inputs(0)
    sostituti = {}  # tensore -> tensore che lo sostituisce (passi senza effetto)

    def vero(i):
        while i in sostituti:
            i = sostituti[i]
        return i

    for n in range(g.OperatorsLength()):
        op = g.Operators(n)
        oc = m.OperatorCodes(op.OpcodeIndex())
        tipo = NOMI[max(oc.BuiltinCode(), oc.DeprecatedBuiltinCode())]
        ins = [int(v) for v in op.InputsAsNumpy()]
        out = int(op.OutputsAsNumpy()[0])
        fi = forma(ins[0]) if ins and ins[0] >= 0 else None

        if tipo in ('CONV_2D', 'DEPTHWISE_CONV_2D'):
            w = dati(ins[1])
            b = dati(ins[2]) if len(ins) > 2 and ins[2] >= 0 else np.zeros(w.shape[0 if tipo == 'CONV_2D' else 3], 'f4')
            if tipo == 'CONV_2D':
                o = opzioni(op, tflite.Conv2DOptions)
                co, kh, kw, ci = w.shape
                wc = w.transpose(0, 3, 1, 2)  # O,H,W,I -> O,I,H,W
                gruppi = 1
                if o.DilationHFactor() != 1 or o.DilationWFactor() != 1:
                    raise SystemExit('dilatazione non prevista')
            else:
                o = opzioni(op, tflite.DepthwiseConv2DOptions)
                _, kh, kw, co = w.shape
                if o.DepthMultiplier() not in (0, 1):
                    raise SystemExit('moltiplicatore non previsto')
                ci = 1
                wc = w[0].transpose(2, 0, 1).reshape(co, 1, kh, kw)
                gruppi = co
            if kh != kw or o.StrideH() != o.StrideW():
                raise SystemExit('finestra non quadrata')
            s = o.StrideH()
            pt, pl, ho, wo = imbottitura(o.Padding(), fi[1], fi[2], kw, s, kh)
            assert [ho, wo] == forma(out)[1:3], (n, ho, wo, forma(out))
            passi.append({'op': 'conv', 'in': nome(vero(ins[0])), 'out': nome(out), 'co': co, 'ci': ci, 'k': kw,
                          's': s, 'pt': pt, 'pl': pl, 'ho': ho, 'wo': wo, 'g': gruppi,
                          'a': ATTIVA[o.FusedActivationFunction()],
                          'w': metti(('w', ins[1]), wc), 'b': metti(('b', ins[2]), b)})
        elif tipo == 'ADD':
            o = opzioni(op, tflite.AddOptions)
            passi.append({'op': 'add', 'in': nome(vero(ins[0])), 'in2': nome(vero(ins[1])), 'out': nome(out),
                          'a': ATTIVA[o.FusedActivationFunction()]})
        elif tipo in ('MAX_POOL_2D', 'AVERAGE_POOL_2D'):
            o = opzioni(op, tflite.Pool2DOptions)
            k, s = o.FilterWidth(), o.StrideW()
            if o.FilterHeight() != k or o.StrideH() != s:
                raise SystemExit('finestra non quadrata')
            pt, pl, ho, wo = imbottitura(o.Padding(), fi[1], fi[2], k, s)
            assert [ho, wo] == forma(out)[1:3]
            passi.append({'op': 'max' if tipo == 'MAX_POOL_2D' else 'media', 'in': nome(vero(ins[0])), 'out': nome(out),
                          'k': k, 's': s, 'pt': pt, 'pl': pl, 'ho': ho, 'wo': wo,
                          'a': ATTIVA[o.FusedActivationFunction()]})
        elif tipo == 'RESIZE_NEAREST_NEIGHBOR':
            o = opzioni(op, tflite.ResizeNearestNeighborOptions)
            ho, wo = forma(out)[1:3]
            passi.append({'op': 'vicino', 'in': nome(vero(ins[0])), 'out': nome(out), 'ho': ho, 'wo': wo,
                          'angoli': bool(o.AlignCorners()), 'mezzo': bool(o.HalfPixelCenters())})
        elif tipo == 'RESHAPE':
            if solo_teste:
                # le uscite del rivelatore: la convoluzione che alimenta il RESHAPE
                fo = forma(out)
                gruppo = 'classi' if fo[-1] != 4 else 'riquadri'
                teste.setdefault(gruppo, []).append(nome(vero(ins[0])))
                continue
            # prima dello strato pieno: 1x1xC diventa C, nello stesso ordine
            if fi[1] * fi[2] != 1:
                raise SystemExit('RESHAPE non previsto')
            sostituti[out] = ins[0]
        elif tipo == 'FULLY_CONNECTED':
            o = opzioni(op, tflite.FullyConnectedOptions)
            w = dati(ins[1])
            b = dati(ins[2]) if len(ins) > 2 and ins[2] >= 0 else np.zeros(w.shape[0], 'f4')
            passi.append({'op': 'pieno', 'in': nome(vero(ins[0])), 'out': nome(out), 'co': int(w.shape[0]),
                          'ci': int(w.shape[1]), 'a': ATTIVA[o.FusedActivationFunction()],
                          'w': metti(('w', ins[1]), w), 'b': metti(('b', ins[2]), b)})
        elif tipo == 'SOFTMAX':
            teste['punti'] = [nome(vero(ins[0]))]  # la normalizzazione si fa in JS
        elif tipo in ('CONCATENATION', 'LOGISTIC') and solo_teste:
            continue
        else:
            raise SystemExit(f'passo non previsto: {tipo}')

    # le etichette che il file porta con sé
    etichette = []
    try:
        z = zipfile.ZipFile(io.BytesIO(buf))
        for f in z.namelist():
            if f.endswith('.txt'):
                etichette = z.read(f).decode('utf-8').splitlines()
    except zipfile.BadZipFile:
        pass

    fi = forma(ingresso)
    modello = {'ingresso': nome(ingresso), 'lato': [fi[1], fi[2]], 'passi': passi, 'teste': teste,
               'etichette': etichette, 'mezzi': True}
    tutti = np.concatenate(pesi)
    open(meta + '.bin', 'wb').write(tutti.astype('<f2').tobytes())
    open(meta + '.json', 'w').write(json.dumps(modello, ensure_ascii=False, separators=(',', ':')))
    print(f'{len(passi)} passi, {tutti.size} pesi, {len(etichette)} etichette, teste {list(teste)}')


main()
