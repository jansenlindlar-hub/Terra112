#!/usr/bin/env python3
"""Legt ein Piper-Modell für die App ab: Gewichte in halber Genauigkeit (halbe Dateigröße; beim Laden rechnet die Laufzeit sie zurück).
   python3 tools/stimme/halb.py modell.onnx app/assets/library/stimme/<name>.onnx      braucht: pip install onnx numpy
Gibt am Ende die Zeile für app/src/stimme/stimmen.js aus (liest dazu modell.onnx.json daneben)."""
import json, os, sys
import numpy as np, onnx
from onnx import TensorProto, helper, numpy_helper
quelle, ziel = sys.argv[1:3]; m = onnx.load(quelle); g = m.graph; neu, vor = [], []
for t in list(g.initializer):
    if t.data_type != TensorProto.FLOAT or int(np.prod(t.dims)) < 64: continue
    b = numpy_helper.to_array(t).astype(np.float16)
    if not np.isfinite(b).all(): continue
    h = numpy_helper.from_array(b, t.name + '_h'); g.initializer.remove(t); vor.append(helper.make_node('Cast', [h.name], [t.name], to=TensorProto.FLOAT, name=f'voll_{len(neu)}')); neu.append(h)
g.initializer.extend(neu); alt = list(g.node); del g.node[:]; g.node.extend(vor + alt); del m.metadata_props[:]; g.doc_string = m.doc_string = ''; onnx.checker.check_model(m); onnx.save(m, ziel)
print(len(neu), 'Gewichte halbiert,', os.path.getsize(quelle) >> 20, '→', os.path.getsize(ziel) >> 20, 'MB')
if os.path.exists(quelle + '.json'):
    c = json.load(open(quelle + '.json')); L = [(z, n[0]) for z, n in c['phoneme_id_map'].items() if len(z) == 1]; nr = []
    for _, n in L:
        if nr and n == nr[-1][1] + 1: nr[-1][1] = n
        else: nr.append([n, n])
    i = c['inference']; name = os.path.splitext(os.path.basename(ziel))[0]
    print(json.dumps({name: {'sr': c['audio']['sample_rate'], 'rausch': i['noise_scale'], 'w': i['noise_w'], 'mehr': c['num_speakers'] > 1, 'laute': ''.join(z for z, _ in L), 'nr': nr}}, ensure_ascii=False))
