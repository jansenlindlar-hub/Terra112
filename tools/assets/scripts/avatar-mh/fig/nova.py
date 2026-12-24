"""Figur nach Vorlage (human-f4): Körper aus MakeHuman, Kleidung als Schalen aus dem Körpernetz geschnitten,
Texturen aus der Lage im Raum gemalt. Aufruf: python3 -I nova.py <rohdaten> <referenz.glb> <ausgabe> <figur-id> [--stage N]"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from skel import Skeleton, conv, unit, write_glb, NB
from mesh import Mesh, shells, merge
import paint as pt
from paint import smooth, hexc

raw, ref, out, fid = sys.argv[1:5]
os.makedirs(out, exist_ok=True)
meta = json.load(open(os.path.join(raw, 'raw.json'))); D = np.load(os.path.join(raw, 'raw.npz')); cfg = meta['config']
sk = Skeleton(meta['bones'], ref); S = sk.S; J = sk.J; idx = sk.idx
report = {}
SKIN, LEGG, TOP, BELT, KNEE, GLOVE, BRACER, CHOKER, HEAD, SCALP, HBAND = range(11)

# ───────────────────────────────────────────────────────── Teile laden ──
P = {}
for p in meta['parts']:
    k = p['name']
    co = conv(D[k + '/co']) * S
    Wd = sk.dense_weights(p['groups'], D[k + '/gv'], D[k + '/gi'], D[k + '/gw'], len(co))
    P[p['kind'] if p['kind'] != 'clothes' else k] = dict(co=co, ln=conv(D[k + '/ln']), lv=D[k + '/lv'], uv=D[k + '/uv'].astype(np.float64), tl=D[k + '/tl'], W=Wd, tex=p['tex'], name=k)
body = P['skin']
m = Mesh.from_part(body['co'], body['lv'], body['uv'], body['tl'], body['W'])
n0v = len(m.P)

# ───────────────────────────────────────────────────────── Körpermaße und Lagen ──
wsum = lambda W, names: W[:, [idx[n] for n in names]].sum(1)
fingers = lambda s: [f'Bip01_{s}_Finger{k}' + e for k in range(5) for e in ('', '1', '2')]
def limb(p, A, B, C, side):
    """Lage an einem Glied A→B→C: t (0 bei A, 1 bei B, 2 bei C), Winkel phi um die Achse in Grad (0 vorn, +90 außen), Abstand."""
    a1 = unit(B - A); a2 = unit(C - B); L1 = np.linalg.norm(B - A); L2 = np.linalg.norm(C - B)
    use2 = (p - B) @ unit(a1 + a2) > 0
    ax = np.where(use2[:, None], a2, a1); org = np.where(use2[:, None], B, A)
    s = ((p - org) * ax).sum(1); t = np.where(use2, 1 + s / L2, s / L1)
    r = (p - org) - s[:, None] * ax
    fr = np.array([0, 0, 1.0]); f0 = unit(fr - (ax @ fr)[:, None] * ax)
    o0 = np.array([side, 0, 0.0]); o1 = o0 - (ax @ o0)[:, None] * ax; o1 = unit(o1 - (o1 * f0).sum(1)[:, None] * f0)
    return t, np.degrees(np.arctan2((r * o1).sum(1), (r * f0).sum(1))), np.linalg.norm(r, axis=1)
SIDES = (('L', 1.0), ('R', -1.0))
HAIRLINE = ([0, 25, 50, 68, 78, 88, 105, 118, 140, 180], [34, 32, 22, 8, 1, 15, 17, -6, -34, -44])    # Haaransatz: Winkel seitlich → Höhe über Augenlinie (Grad)
HB_AXIS = unit(np.array([0, 0.988, -0.156])); HB_CENTER = float(np.degrees(np.arccos(0.355))); HB_HALF = float(cfg.get('headband_half', 8.5))
CAP_EDGE = HB_CENTER + HB_HALF; AR_AZ, AR_LO, AR_H = 19.0, 5.0, 14.0      # Kappe: alles oberhalb der Kante; hinten ein Bogen (Öffnung) über dem Verschlussband
CAP_TILT = float(np.degrees(np.arctan2(-HB_AXIS[2], HB_AXIS[1]))); CROWN_EL = 90 - CAP_TILT - (CAP_EDGE - AR_LO - 0.45 * AR_H)   # Stirnband (Grad)
def descendants(root):
    r = idx[root]; res = []
    for i in range(NB):
        j = i
        while j >= 0 and j != r: j = sk.parent[j]
        if j == r: res.append(sk.names[i])
    return res
HEADBONES = descendants('Bip01_Head')
LM = dict(hipY=J['Bip01'][1], neck=J['Bip01_Neck'], head=J['Bip01_Head'], nip=(sk.tail('breast.L') + sk.tail('breast.R')) / 2,
          eye=(J['Bip01_LEye'] + J['Bip01_REye']) / 2, shz=J['Bip01_L_UpperArm'][2], spz=J['Bip01_Spine1'][2])
yN = LM['nip'][1]; yC = LM['neck'][1]
LM['headC'] = np.array([0, LM['eye'][1] + 0.005, LM['eye'][2] - 0.095])
report['Maße'] = {k: (np.round(v, 3).tolist() if hasattr(v, 'tolist') else round(float(v), 3)) for k, v in LM.items()}

def fields(p, W):
    """Alle Schnittfelder für Punkte p mit Gewichten W. Vorzeichen: > 0 heißt „gehört dazu“ (siehe je Feld)."""
    F = {}
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    armU = {s: wsum(W, [f'Bip01_{s}_UpperArm']) for s, _ in SIDES}
    armL = {s: np.clip(wsum(W, [f'Bip01_{s}_Forearm', f'Bip01_{s}_Hand'] + fingers(s)), 0, 1) for s, _ in SIDES}
    arm = np.clip(sum(armU[s] + armL[s] for s, _ in SIDES), 0, 1)
    leg = {s: np.clip(wsum(W, [f'Bip01_{s}_Thigh', f'Bip01_{s}_Calf', f'Bip01_{s}_Foot', f'Bip01_{s}_Toe0']), 0, 1) for s, _ in SIDES}
    headw = np.clip(wsum(W, HEADBONES), 0, 1)
    neckw = wsum(W, ['Bip01_Neck'])
    th = np.degrees(np.arctan2(x, z - LM['spz']))                                  # Winkel um den Rumpf, 0 = vorn
    F['thc'] = np.cos(np.radians(th)); F['ths'] = np.sin(np.radians(th))
    # Gürtel: Oberkante vorn tiefer als an den Seiten; darunter beginnt die Leggings
    ybt = LM['hipY'] + 0.108 - 0.034 * np.clip(np.cos(np.radians(th)), 0, 1) ** 1.5
    F['belt_top'] = (y - ybt) * (1 - arm) + 0.5 * arm
    F['belt_bot'] = (y - (ybt - 0.042)) * (1 - arm) + 0.5 * arm
    # Top: Saum unter der Brust, V-Ausschnitt vorn, flacher Bogen im Nacken, kurze Ärmel
    F['hem'] = y - (yN - 0.118)
    ytip = yN - 0.064
    hw = 0.095 * (1 - np.exp(-np.clip(y - ytip, 0, None) / 0.11))
    front = np.abs(x) - hw
    back = (yC - 0.045 + 5.5 * x * x) - y
    F['neck'] = front * smooth(LM['shz'] - 0.03, LM['shz'] + 0.03, z) + back * (1 - smooth(LM['shz'] - 0.03, LM['shz'] + 0.03, z))
    sl = np.full(len(p), 0.2); kn = np.full(len(p), -1.0); cuff = np.full(len(p), -0.3); fing = np.full(len(p), 0.02); br = np.full(len(p), -1.0)
    for k in ('lt', 'lc', 'ls', 'at', 'ac', 'as'): F[k] = np.zeros(len(p))
    F['side'] = np.where(x >= 0, 1.0, -1.0); F['armw'] = arm
    for s, sg in SIDES:
        b = lambda k: J[f'Bip01_{s}_{k}']
        t, phi, _ = limb(p, b('UpperArm'), b('Forearm'), b('Hand'), sg)
        L1 = np.linalg.norm(b('Forearm') - b('UpperArm')); L2 = np.linalg.norm(b('Hand') - b('Forearm'))
        aw = np.clip(armU[s] + armL[s], 0, 1)
        sl = np.minimum(sl, 0.2 * (1 - aw) + (0.34 - t) * L1 * aw)
        cuff = np.maximum(cuff, -0.3 * (1 - armL[s]) + (t - 1.70) * L2 * armL[s])
        # Handrücken: dorthin zeigt die Stulpe
        back_dir = unit(np.cross(b('Finger1') - b('Finger4'), b('Finger2') - b('Hand')))
        if back_dir @ np.array([sg, 1.0, 0]) < 0: back_dir = -back_dir
        _, pb, _ = limb((b('Hand') - 0.03 * unit(b('Hand') - b('Forearm')) + back_dir * 0.03)[None], b('UpperArm'), b('Forearm'), b('Hand'), sg)
        dphi = (phi - pb[0] + 180) % 360 - 180
        sup = 1 - ((np.abs(dphi) / 56) ** 4 + (np.abs(t - 1.86) / 0.125) ** 4) ** 0.25
        br = np.maximum(br, -1.0 * (1 - armL[s]) + sup * armL[s])
        on = x * sg >= 0; F['at'][on] = t[on]; F['ac'][on] = np.cos(np.radians(dphi[on])); F['as'][on] = np.sin(np.radians(dphi[on]))
        for k in range(5):
            b0, b1 = (f'Bip01_{s}_Finger01', f'Bip01_{s}_Finger02') if k == 0 else (f'Bip01_{s}_Finger{k}', f'Bip01_{s}_Finger{k}1')
            d = unit(J[b1] - J[b0]); cut = J[b0] + (J[b1] - J[b0]) * (0.35 if k == 0 else 0.5)
            mk = wsum(W, [f'Bip01_{s}_Finger{k}' + e for e in (('1', '2') if k == 0 else ('', '1', '2'))])
            w_ = smooth(0.3, 0.7, mk)
            fing = np.minimum(fing, 0.02 * (1 - w_) - ((p - cut) @ d) * w_)
        t, phi, _ = limb(p, b('Thigh'), b('Calf'), b('Foot'), sg)
        sup = 1 - ((np.abs(phi) / 50) ** 4 + (np.abs(t - 1.03) / 0.17) ** 4) ** 0.25
        kn = np.maximum(kn, -1.0 * (1 - leg[s]) + sup * leg[s])
        on = x * sg >= 0; F['lt'][on] = t[on]; F['lc'][on] = np.cos(np.radians(phi[on])); F['ls'][on] = np.sin(np.radians(phi[on]))
    F['sleeve'] = sl; F['knee'] = kn; F['cuff'] = cuff; F['finger'] = fing; F['bracer'] = br
    # Halsband: zwei Ebenen quer zur Halsachse; darunter beginnt der Körper, darüber der Kopf
    ax = unit(LM['head'] - LM['neck']); c = LM['neck'] + 0.5 * (LM['head'] - LM['neck'])
    d = (p - c) @ ax; rad = np.linalg.norm((p - c) - d[:, None] * ax, axis=1); near = 1 - smooth(0.07, 0.09, rad)
    F['chA'] = -0.05 * (1 - near) + (d + 0.0065) * near; F['chB'] = -0.05 * (1 - near) + (0.0065 - d) * near
    F['neckd'] = d; F['headw'] = np.clip(headw + neckw, 0, 1)
    # Haaransatz: Höhe über einer Linie um den Kopf (Stirn hoch, Schläfe tiefer, Ohr frei, Nacken tief)
    dv = unit(p - LM['headC']); az = np.abs(np.degrees(np.arctan2(dv[:, 0], dv[:, 2]))); el = np.degrees(np.arcsin(np.clip(dv[:, 1], -1, 1)))
    line = np.interp(az, *HAIRLINE)
    strict = smooth(0.5, 0.9, headw) * smooth(0.02, 0.04, d)
    strict_h = smooth(0.5, 0.9, np.clip(headw + neckw, 0, 1)) * smooth(0.012, 0.030, d)   # Nackenhaar reicht bis auf den Hals (dort zählt auch das Halsgewicht)
    F['hair'] = -30 * (1 - strict_h) + (el - line) * strict_h
    F['hdx'], F['hdy'], F['hdz'] = dv[:, 0], dv[:, 1], dv[:, 2]
    # Stirnband: Ring um den Kopf, vorn auf dem Haaransatz, hinten unter dem Pferdeschwanz am Hinterkopf (Achse leicht nach hinten geneigt)
    dang = HB_CENTER - np.degrees(np.arccos(np.clip(dv @ HB_AXIS, -1, 1)))            # > 0: oberhalb der Bandmitte
    F['hb_lo'] = -30 * (1 - strict) + (dang + HB_HALF) * strict; dE = dang + HB_HALF; q_ = np.sqrt(((180 - az) / AR_AZ) ** 2 + (np.maximum(dE - AR_LO, 0) / AR_H) ** 2)
    F['hb_hi'] = -15 * np.minimum(1 - q_, (dE - AR_LO) / AR_H * 3)                     # > 0: außerhalb der Öffnung
    return F

for k, v in fields(m.P, m.W).items(): m.F[k] = v
skinpart = [p_ for p_ in meta['parts'] if p_['kind'] == 'skin'][0]
def group_field(prefixes):
    g = np.array([any(n.startswith(q) for q in prefixes) and n in meta['bones'] for n in skinpart['groups']])
    acc = np.zeros(len(body['co'])); gi = D['skin/gi']; sel = g[gi]
    np.add.at(acc, D['skin/gv'][sel], D['skin/gw'][sel])
    return acc[m.VID]
for name, pre in (('lips', ('oris',)), ('lidup', ('orbicularis03',)), ('lidlo', ('orbicularis04',)), ('browm', ('oculi',))): m.F[name] = group_field(pre)
for name in ('belt_top', 'belt_bot', 'knee', 'hem', 'neck', 'sleeve', 'cuff', 'finger', 'bracer', 'chA', 'chB', 'hair', 'hb_lo', 'hb_hi'):
    m.slice(name)
tm = lambda k: m.tri_mean(k)
R = np.full(len(m.T), SKIN)
R[(tm('headw') > 0.5) & (tm('neckd') > 0)] = HEAD
R[tm('belt_bot') < 0] = LEGG
R[(tm('hem') > 0) & (tm('neck') > 0) & (tm('sleeve') > 0) & (tm('belt_top') > 0) & (R != HEAD)] = TOP
R[(tm('belt_top') < 0) & (tm('belt_bot') > 0)] = BELT
R[(tm('knee') > 0) & (R == LEGG)] = KNEE
glove = (tm('cuff') > 0) & (tm('finger') > 0)
R[glove] = GLOVE; R[glove & (tm('bracer') > 0)] = BRACER
R[(tm('chA') > 0) & (tm('chB') > 0)] = CHOKER
R[(R == HEAD) & (tm('hair') > 0)] = SCALP
R[((R == HEAD) | (R == SCALP)) & (tm('hb_lo') > 0) & (tm('hb_hi') > 0)] = HBAND
# Naht der Kopf-Abwicklung: hinten in der Mitte (liegt unter dem Pferdeschwanz)
m.F['hseam'] = m.P[:, 0].copy()
R = R[m.slice('hseam', (R == HEAD) & (m.P[m.T][:, :, 2].mean(1) < LM['headC'][2]))]
# Naht der Haarkappe: vom Wirbel gerade nach hinten unten
CROWN = unit(np.array([0, np.sin(np.radians(CROWN_EL)), -np.cos(np.radians(CROWN_EL))])); E1 = np.array([0, np.cos(np.radians(CROWN_EL)), np.sin(np.radians(CROWN_EL))])   # Zopfansatz: Mitte der Öffnung
m.F['sseam'] = m.P[:, 0].copy()
R = R[m.slice('sseam', (R == SCALP) & (((m.P[m.T].mean(1) - LM['headC']) @ E1) < 0))]
N0 = m.normals()
OFF = {HBAND: 0.0032, SKIN: 0, HEAD: 0, LEGG: 0.0020, TOP: 0.0026, BELT: 0.0065, KNEE: 0.0078, GLOVE: 0.0025, BRACER: 0.0062, CHOKER: 0.0022}
def offset_of(r, vi):
    if r == SCALP:                                   # am Ansatz fast auf der Haut, darüber Fülle; zum Wirbel hin etwas mehr
        dv_ = unit(m.P[vi] - LM['headC'])
        return 0.0004 + 0.0080 * smooth(0, 9, m.F['hair'][vi]) + 0.004 * smooth(0.8, 0.98, dv_ @ CROWN)
    if r == HBAND:                                   # Kappe: an der Kante eng, darüber Luft; vorn steht die Front etwas vor
        dE = m.F['hb_lo'][vi]; dv_ = unit(m.P[vi] - LM['headC'])
        front = smooth(0.35, 0.9, dv_[:, 2]) * smooth(3, 20, dE) * (1 - smooth(38, 60, dE))
        return 0.0036 + 0.0070 * smooth(0, 15, dE) + 0.0050 * front
    return np.full(len(vi), OFF[int(r)], np.float64)
sh = shells(m, R, N0, offset_of)
NAMES = ['Haut', 'Leggings', 'Top', 'Gürtel', 'Knieschoner', 'Handschuh', 'Stulpe', 'Halsband', 'Kopf', 'Kopfhaar', 'Stirnband']
report['Netz'] = f"Körper {n0v} → {len(m.P)} Punkte nach dem Schneiden; " + ', '.join(f"{NAMES[r]} {len(q['T'])}" for r, q in sh.items())

# ───────────────────────────────────────────────────────── Texturen ──
SZ = int(os.environ.get('SZ', 2048))
uvpx = lambda UV: np.stack([UV[:, 0], 1 - UV[:, 1]], 1)                              # Ursprung oben links
import nova_paint
ctx = dict(m=m, sh=sh, SZ=SZ, out=out, LM=LM, cfg=cfg, sk=sk, J=J, parts=P, report=report, uvpx=uvpx, yN=yN, yC=yC,
           R=dict(SKIN=SKIN, LEGG=LEGG, TOP=TOP, BELT=BELT, KNEE=KNEE, GLOVE=GLOVE, BRACER=BRACER, CHOKER=CHOKER, HEAD=HEAD, SCALP=SCALP, HBAND=HBAND))
hs_t = m.T[(R == HEAD) | (R == SCALP) | (R == HBAND)]; hs_u, hs_i = np.unique(hs_t, return_inverse=True)
ctx['cap'] = dict(axis=HB_AXIS, edge=CAP_EDGE); ctx['crown_e1'] = E1
ctx['head_skin'] = dict(P=m.P[hs_u], N=N0[hs_u], UV=m.UV[hs_u], W=m.W[hs_u], T=hs_i.reshape(-1, 3), src=hs_u)
bm = nova_paint.paint_body(ctx)
hd = nova_paint.paint_head(ctx)

def simple(part):
    """Teil aus MakeHuman unverändert übernehmen (Punkte nach Lage, UV, Normale vereint)."""
    tl = part['tl']; used = np.unique(tl)
    key = np.concatenate([part['lv'][used][:, None], np.round(part['uv'][used] * 16384), np.round(part['ln'][used] * 100)], 1).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    lmap = np.zeros(len(part['lv']), np.int64); lmap[used] = inv.ravel(); lo_ = used[first]; vi = part['lv'][lo_]
    return dict(P=part['co'][vi], N=part['ln'][lo_], UV=part['uv'][lo_], W=part['W'][vi], T=lmap[tl])
import nova_gear
ctx['simple'] = simple
gear = nova_gear.build(ctx)
glass = nova_gear.glasses(ctx)

# ───────────────────────────────────────────────────────── Modell schreiben ──
import nova_hair
ctx['simple'] = simple; ctx['crown_dir'] = CROWN; ctx['hairline'] = HAIRLINE
nova_hair.atlas(ctx)
hair = nova_hair.build(ctx, sh[SCALP])
gl = lambda q, uv=None: dict(pos=q['P'], nrm=q['N'], uv=(uvpx(q['UV']) if uv is None else uv), W=q['W'], idx=q['T'])
prims = [gl(bm), gl(hd, hd['UV2']), gl(hair, hair['UV']), gl(gear, gear['UV']), gl(glass, glass['UV'])]
mat = lambda n, r, **kw: dict({'name': n, 'extras': {'slot': n}, 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': r}}, **kw)
mats = [mat('body', 0.8), mat('head', 0.55), mat('hair', 0.5, alphaMode='MASK', alphaCutoff=0.4, doubleSided=True), mat('gear', 0.6), mat('glass', 0.1, alphaMode='BLEND', doubleSided=True)]
ymax = float(max(bm['P'][:, 1].max(), hd['P'][:, 1].max()))
terra = write_glb(os.path.join(out, 'model.glb'), sk, fid, prims, mats,
                  {'figure': fid, 'sex': 'f', 'source': 'MakeHuman Community (Grundnetz, Haut, Stiefelform), gebaut mit MPFB2; Kleidung, Haar und Texturen erzeugt (tools/assets/scripts/avatar-mh/fig)',
                   'units': 'm', 'up': '+Y', 'front': '+Z', 'height': round(ymax, 4), 'skin': 'head', 'slots': ['body', 'head', 'hair', 'gear', 'glass'], 'orm': ['body', 'gear', 'glass'], 'hairRough': 0.68, 'hairEnv': 0.14, 'hairNormal': True, 'harness': {'belt': False, 'chest': False, 'endY': round(float(yN - 0.066), 3)}, 'blink': cfg.get('blink', [0.0085, 0.0022, 0.05])})
report['Modell'] = f"{terra['vertices']} Punkte, {terra['triangles']} Dreiecke, Höhe {terra['height']} m, Maßstab {S:.4f}"
json.dump({'terra': terra, 'report': report}, open(os.path.join(out, 'build.json'), 'w'), indent=1, ensure_ascii=False)
for k, v in report.items(): print(k, '·', v)
print('Dateien:', {f: os.path.getsize(os.path.join(out, f)) // 1024 for f in sorted(os.listdir(out))})
