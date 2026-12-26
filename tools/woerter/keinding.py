#!/usr/bin/env python3
"""Häufige Wörter, die kein Ding benennen: Verben, Eigenschafts- und Umstandswörter samt ihrer Beugung. Aus einem unbekannten Wort erfindet
GENESIS ein Wesen; aus „erzähl“ oder „vielleicht“ soll es das nicht. Trägt sie als „kein“ in den Wortschatz ein.

    pip install wordfreq
    python3 keinding.py /tmp/wn ../../app/assets/library/wortschatz.json

Häufigkeiten: wordfreq (Robyn Speer, CC BY-SA 4.0). Wortarten: OdeNet und WordNet, wie in README.md beschrieben.
"""
import collections, json, re, sys
from wordfreq import top_n_list

WN, ZIEL = sys.argv[1:3]
def glatt(s):
    s = s.lower()
    for a, b in (('ä', 'ae'), ('ö', 'oe'), ('ü', 'ue'), ('ß', 'ss')): s = s.replace(a, b)
    return s
pos = collections.defaultdict(set)
for m in re.finditer(r'<Lemma writtenForm="([^"]+)" partOfSpeech="(\w)"', open(f'{WN}/od/odenet_oneline.xml', encoding='utf8').read()): pos[glatt(m.group(1))].add(m.group(2))
nomen = {w for w, p in pos.items() if 'n' in p}; verb = {w for w, p in pos.items() if 'v' in p}; adj = {w for w, p in pos.items() if p & {'a', 's', 'r'}}
def grund(w):
    """Kommt die Form von einem Verb oder Eigenschaftswort?"""
    K, A = [w], [w]
    for e in ('e', 'st', 't', 'te', 'ten', 'test', 'tet', 'et', 'est', 'end', 'en', 'n', ''):
        if w.endswith(e) and len(w) - len(e) >= 3: s = w[:len(w) - len(e)] if e else w; K += [s + 'en', s + 'n', s + 'ern', s + 'eln']
    if w.startswith('ge') and len(w) > 5:
        for e in ('t', 'en', 'et'):
            if w.endswith(e): s = w[2:-len(e)]; K += [s + 'en', s + 'n']
    for e in ('e', 'en', 'er', 'es', 'em', 'ere', 'eren', 'erer', 'eres', 'ste', 'sten', 'ster', 'stes'):
        if w.endswith(e) and len(w) - len(e) >= 3: A.append(w[:-len(e)])
    return any(k in verb and k not in nomen for k in K) or any(k in adj for k in A)
de = []
for w in top_n_list('de', 14000):
    if re.fullmatch('[a-zäöüß]{3,18}', w):
        w = glatt(w)
        if w not in nomen and w not in de and grund(w): de.append(w)
def liste(p): return {z.split()[0] for z in open(f'{WN}/package/dict/index.{p}', encoding='utf8') if not z.startswith(' ')}
N, R = liste('noun'), liste('verb') | liste('adj') | liste('adv')
en = [w for w in top_n_list('en', 9000) if re.fullmatch('[a-z]{3,16}', w) and w not in N and not (w.endswith('s') and w[:-1] in N) and (w in R or any(w.endswith(e) and (w[:-len(e)] in R or w[:-len(e)] + 'e' in R) for e in ('ed', 'ing', 's', 'er', 'est', 'ly')))]
j = json.load(open(ZIEL, encoding='utf8')); j['kein'] = ' '.join(sorted(set(de) | set(en))); json.dump(j, open(ZIEL, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(len(set(de) | set(en)), 'Wörter,', len(j['kein']), 'Zeichen')
