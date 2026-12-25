#!/usr/bin/env python3
"""Baut das Wörterbuch der Stimmen: Wort → Lautschrift, so wie es im Satz klingt (unbetonte Wörter bleiben unbetont).
   python3 tools/stimme/woerterbuch.py saetze.json      → app/src/stimme/worte.js
Die Lautschrift kommt aus eSpeak NG. Es wird nur hier als Werkzeug benutzt und nicht ausgeliefert:
   pip install espeakng-loader phonemizer-fork"""
import collections, json, os, re, sys
import espeakng_loader
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
from phonemizer import phonemize
from phonemizer.separator import Separator
S = json.load(open(sys.argv[1])); aus = {}; NAMEN = {'tedo', 'mirel', 'katol', 'koral', 'orel'}
wort = lambda s: re.findall(r"[^\W_]+(?:['’-][^\W_]+)*", s)
def laut(L, lang): return phonemize(L, language=lang, backend='espeak', preserve_punctuation=False, with_stress=True, strip=True, separator=Separator(word='|', syllable='', phone=''), njobs=1, language_switch='remove-flags')
for l, lang in (('de', 'de'), ('en', 'en-us')):
    # Satzteile zwischen Satzzeichen einzeln: So bleibt die Zuordnung Wort für Wort sicher
    T = [t.strip() for s in S[l] for t in re.split(r'[.!?…,:;„“”"()–]+', s) if t.strip()]; T = list(dict.fromkeys(T)); P = laut(T, lang); C = collections.defaultdict(collections.Counter); schief = 0
    for t, p in zip(T, P):
        W, Q = wort(t), [q for q in p.split('|') if q]
        if len(W) != len(Q): schief += 1; continue
        for w, q in zip(W, Q): C[w.lower().replace('’', "'")][q.strip()] += 1
    alle = {w.lower().replace('’', "'") for t in T for w in wort(t)}; rest = sorted(alle - set(C)); E = laut(rest, lang) if rest else []
    for w, q in zip(rest, E): C[w][q.replace('|', '').strip()] += 1
    D = {w: c.most_common(1)[0][0] for w, c in C.items() if w not in NAMEN and not w.isdigit() and (len(w) > 1 or w in ('i', 'a', 'o'))}; aus[l] = D; print(l, len(T), 'Satzteile,', schief, 'nicht zuzuordnen,', len(rest), 'Wörter einzeln,', len(D), 'im Wörterbuch')
    print('  ', [(w, D.get(w)) for w in (['der', 'ist', 'ich', 'verzauberten', 'weißt', 'daran'] if l == 'de' else ['the', 'is', 'enchanted', "don't", 'to', 'remember'])])
# Was der Übersetzer falsch betont, steht hier fest
FEST = {'de': {'genesis': 'ɡˈeːnezɪs'}}
for l, F in FEST.items(): aus[l].update(F)
# Silbenträger kennen die Modelle nicht: „Rätsl̩“ → „Rätsəl“
for D in aus.values():
    for w, q in D.items(): D[w] = re.sub('([lnmr])\u0329', 'ə\\1', q)
z = lambda D: '\\n'.join(f'{w} {q}' for w, q in sorted(D.items())).replace("'", "\\'")
os.makedirs('app/src/stimme', exist_ok=True)
open('app/src/stimme/worte.js', 'w').write('// Automatisch erzeugt von tools/stimme/woerterbuch.py – nicht von Hand ändern.\n// Wort und Lautschrift, eine Zeile je Wort. Was hier fehlt (Namen, neue Wörter), liest laute.js nach Regeln.\n' + ''.join(f"export const {l.upper()} = '{z(aus[l])}';\n" for l in aus)); print(os.path.getsize('app/src/stimme/worte.js') // 1024, 'KB')
