#!/usr/bin/env python3
"""Baut den Wortschatz von GENESIS: Zu jedem deutschen und englischen Hauptwort, das etwas Sichtbares meint, das nächstverwandte Rezept.

Quellen (werden nicht mitgeliefert, siehe README.md): OdeNet (deutsch, CC BY-SA 4.0), WordNet 3.1 (englisch), CILI (Verbindung der beiden).
Verwandt heißt: Im Netz der Oberbegriffe wird vom Wort aus so lange hinaufgestiegen, bis ein Begriff kommt, den ein Rezept trifft
(Dackel → Hund). Bei Tieren, Pflanzen und Speisen darf es auch ein naher Geschwisterbegriff sein (Okapi → Giraffe).

Aufruf: python3 bauen.py <ordner mit od/ package/ cili/> <rezepte.json> <ausgabe roh.json>
"""
import collections, heapq, html, json, re, sys, xml.etree.ElementTree as ET
D, REZ, AUS = sys.argv[1].rstrip('/') + '/', sys.argv[2], sys.argv[3]; HIER = __file__.rsplit('/', 1)[0]
LEX = ['adj.all', 'adj.pert', 'adv.all', 'Tops', 'act', 'animal', 'artifact', 'attribute', 'body', 'cognition', 'communication', 'event', 'feeling', 'food', 'group', 'location', 'motive', 'object', 'person', 'phenomenon', 'plant', 'possession', 'process', 'quantity', 'relation', 'shape', 'state', 'substance', 'time']
GUT = {'animal', 'artifact', 'object', 'plant', 'food', 'person', 'body', 'phenomenon'}
# Schimpfwörter, Sexuelles und Menschenverachtendes gehören nicht in den Wortschatz
NEIN = re.compile(r'(hure|fotze|m(oe|ö)se|fick|arsch|nutte|neger|mohr|kanak|zigeuner|^jude|j(ue|ü)d|nazi|konzentrationslager|vernichtungs|kastrat|penis|vagin|titte|busen|porno|ejakul|sperma|vorsaft|lusttropf|lustperle|sehnsuchtstropf|klitor|kitzler|orgas|dildo|vibrator|bordell|puff$|dirne|strich(er|junge)|schwuchtel|tunte|lesbe|kr(ue|ü)ppel|spast|idiot|depp|trottel|hosenscheis|scheis|kacke|pisse|furz|kot$|exkrement|leiche|abtreib|totgeburt|f(oe|ö)tus|embryo|kondom|tampon|binde$|droge|heroin|kokain|haschisch|marihuana|crack|joint|bong|hitler|reichs|f(ue|ü)hrer$|gaskammer|galgen|guillotin|schafott|henker|folter|whore|bitch|slut|nigger|negro|penis|vagina|breast|genital|orgasm|semen|condom|cocaine|heroin|corpse|fetus|abortion|faggot|dyke|cripple|retard|jew|gypsy|sex|erotic|porn|brothel|prostitut|gallows|torture|suicid|selbstm|fresser$|penner$|schlitzaug|bimbo|kameltreib|asylant|schmarotz|parasit$|untermensch|weib$|weibs|schlampe|flittchen|luder|nymphoman|p(ae|ä)derast|vergewalt|m(oe|ö)rder|murder|rapist|terrorist|attent(ae|ä)t)', re.I)

S, IDX, HAEUF = {}, {}, {}
for z in open(D + 'package/dict/data.noun', encoding='latin1'):
    if z.startswith('  '): continue
    a, _, g = z.partition(' | '); f = a.split(' '); n = int(f[3], 16); i = 4 + 2 * n; p = int(f[i]); i += 1; up = []
    for _k in range(p):
        q = f[i:i + 4]; i += 4
        if q[0] in ('@', '@i') and q[2] == 'n': up.append(q[1])
    S[f[0]] = dict(w=[f[4 + 2 * k] for k in range(n)], lf=LEX[int(f[1])], up=up, g=g.strip())
for z in open(D + 'package/dict/index.noun', encoding='latin1'):
    if z.startswith('  '): continue
    f = z.split(); n = int(f[2]); IDX[f[0]] = f[-n:]; HAEUF[f[0]] = int(f[-n - 1])
ILI = {a: b[:-2] for a, b in (z.split() for z in open(D + 'cili/ili-map-pwn31.tab')) if b.endswith('-n')}
OS, LE = {}, collections.defaultdict(list)
for _e, e in ET.iterparse(D + 'od/odenet/wordnet/deWordNet.xml'):
    if e.tag == 'Synset': OS[e.get('id')] = (ILI.get(e.get('ili')), [r.get('target') for r in e.findall('SynsetRelation') if r.get('relType') == 'hypernym']); e.clear()
    elif e.tag == 'LexicalEntry':
        L = e.find('Lemma')
        if L is not None and L.get('partOfSpeech') == 'n': LE[html.unescape(L.get('writtenForm'))] += [x.get('synset') for x in e.findall('Sense')]
        e.clear()

# ── Anker: welcher Begriff ist welches Rezept?
R, A = json.load(open(REZ)), {}
for k, r in R.items():
    en = r['en'].lower().replace(' ', '_').replace('-', '_'); W = [en, en.replace('_', ''), en.split('_')[-1]] + [w.rstrip('*').strip('_') for w in r['w'].split()]
    ok = GUT if not r['lebt'] else ({'person', 'animal', 'cognition'} if r['leut'] else {'animal', 'cognition', 'person'})
    for w in W:
        c = [o for o in IDX.get(w, []) if S[o]['lf'] in ok]
        if c: A[k] = [c[0]]; break
for z in open(HIER + '/anker.txt', encoding='utf8'):
    if z.startswith('#') or '=' not in z: continue
    k, v = z.strip().split('=', 1); L = []
    for q in v.split(';'):
        if not q: continue
        w, _, sub = q.partition('|'); c = sorted((o for o in IDX.get(w.lower(), []) if sub in S[o]['g']), key=lambda o: S[o]['lf'] not in GUT)
        if c: L.append(c[0])
    if L: A[k] = L
    else: A.pop(k, None)
AN = {}
for k, L in A.items():
    for i, o in enumerate(L): AN.setdefault(o, (k, i * 0.01))
DOWN = collections.defaultdict(list)
for o, s in S.items():
    for u in s['up']: DOWN[u].append(o)

def nah(o):
    best, schon, Q = None, {}, [(0, o)]
    while Q:
        c, x = heapq.heappop(Q)
        if x in schon: continue
        schon[x] = c
        if x in AN: best = (c + AN[x][1], AN[x][0], 'auf'); break
        if c < 9:
            for u in S[x]['up']: heapq.heappush(Q, (c + 1, u))
    if S[o]['lf'] in GUT and (best is None or best[0] > 2.2):
        for x, c in list(schon.items()):
            if c > 2 or c == 0 or len(DOWN[x]) > (400 if S[o]['lf'] in ('animal', 'plant', 'food') else 45): continue
            for y in DOWN[x]:
                q = (c + 2.2 + AN[y][1], AN[y][0], 'neben') if y in AN else next(((c + 3.4 + AN[z][1], AN[z][0], 'neben') for z in DOWN[y] if z in AN), None)
                if q and (best is None or q < best): best = q
    return best
N = {}
def gut(o, w):
    if o not in N: N[o] = nah(o)
    n, lf = N[o], S[o]['lf']
    if lf == 'person' and (not n or n[0] > 3.4): n = (3.5, 'frau' if re.search(r'(in|frau|maid|mädchen|dame|tochter|mutter|woman|girl|lady|ess)$', w) else 'mann', 'auf')
    return n if n and (n[0] <= 5.2 if n[2] == 'auf' else n[0] <= (4.4 if lf in ('animal', 'plant', 'food') else 3.3)) else None
def begriff(i, t=0):
    o = OS.get(i)
    if not o: return None
    if o[0] in S: return o[0], t
    return next((q for q in (begriff(u, t + 1) for u in o[1]) if q), None) if t < 3 else None
FARBE = [('r', r'\b(red|reddish|scarlet|crimson)\b'), ('b', r'\b(blue|bluish)\b'), ('y', r'\b(yellow|yellowish|golden)\b'), ('w', r'\b(white|whitish)\b'), ('s', r'\b(black|blackish)\b'), ('n', r'\b(brown|brownish|chestnut)\b'), ('u', r'\b(gr[ea]y|gr[ea]yish)\b'), ('o', r'\borange\b(?! tree)'), ('l', r'\b(purple|violet|purplish)\b'), ('p', r'\bpink\b'), ('t', r'\b(green|greenish)\b')]
def marke(o, k):
    """Was die Erklärung über Größe und Farbe verrät"""
    g, m = S[o]['g'].split(';')[0], ''
    if o in AN: return ''
    if re.search(r'\b(tiny|small|little|dwarf|miniature|short)\b', g): m += 'k'
    elif re.search(r'\b(large|huge|giant|big|tall|massive|enormous|largest)\b', g): m += 'g'
    if S[o]['lf'] in ('animal', 'plant', 'food') and not re.search(r'tree', g):
        f = sorted((x.start(), c) for c, r in FARBE for x in [re.search(r, g)] if x)
        if f: m += f[0][1]
    return m
def nimm(E, w, C):
    if C: C.sort(); c = C[0]; E[w] = [c[1], round(c[0], 2), marke(c[2], c[1])]
DE, EN = {}, {}
for w, L in LE.items():
    if not re.fullmatch(r'[A-ZÄÖÜ][A-Za-zÄÖÜäöüßéèàô-]{2,24}', w) or NEIN.search(w): continue
    C = []
    for i in L:
        q = begriff(i)
        if q and S[q[0]]['lf'] in GUT:
            n = gut(q[0], w)
            if n: C.append((n[0] + q[1] * 0.8, n[1], q[0]))
    if len(C) >= 0.3 * len(L): nimm(DE, w, C)
for w, L in IDX.items():
    if not re.fullmatch(r'[a-z]{3,20}', w) or HAEUF[w] < 1 or NEIN.search(w): continue
    nimm(EN, w, [(n[0] + 0.7 * j, n[1], o) for j, o in enumerate(L[:2]) if S[o]['lf'] in GUT and (j == 0 or S[o]['lf'] != 'person') for n in [gut(o, w)] if n and n[0] <= 4])
json.dump(dict(de=DE, en=EN), open(AUS, 'w'), ensure_ascii=False); print(len(A), 'Anker,', len(DE), 'deutsche,', len(EN), 'englische Wörter')
