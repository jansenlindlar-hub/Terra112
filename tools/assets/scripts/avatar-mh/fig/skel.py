"""Skelett: MakeHuman-Knochen → Biped der TERRA-Figuren (Namen, Achsen, Reihenfolge wie die Aufnahmen sie brauchen).
Dazu das Schreiben der Modelldatei (GLB). Aus rerig.py herausgelöst; Erklärung der Ausgleichsdrehungen siehe dort."""
import json, re, struct, sys, os
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from glbio import read_glb, world_matrices, mat_to_quat

conv = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1).astype(np.float64)   # Blender → TERRA (+Y oben, +Z vorn)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
NB = 81

def arc(a, b):
    a = unit(a); b = unit(b); v = np.cross(a, b); c = float(a @ b); s2 = float(v @ v)
    if s2 < 1e-12: return np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K * ((1 - c) / s2)
def frame(d, across):
    x = unit(d); z = unit(np.cross(x, across)); y = np.cross(z, x)
    return np.stack([x, y, z], 1)
def yaw(a, b):
    ang = np.arctan2(b[0], b[2]) - np.arctan2(a[0], a[2]); c, s_ = np.cos(ang), np.sin(ang)
    return np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]])

class Skeleton:
    def __init__(self, MHB, ref_glb):
        self.MHB = MHB
        hip_raw = (conv(np.array(MHB['upperleg01.L']['head'])) + conv(np.array(MHB['upperleg01.R']['head']))) / 2
        self.S = S = 0.927 / hip_raw[1]
        self.head = head = lambda n: conv(np.array(MHB[n]['head'])) * S
        self.tail = tail = lambda n: conv(np.array(MHB[n]['tail'])) * S
        js, _ = read_glb(ref_glb); Wm, parent = world_matrices(js)
        self.parent = parent; self.ref = js
        self.names = names = [js['nodes'][i]['name'] for i in range(NB)]
        self.idx = idx = {n: i for i, n in enumerate(names)}
        Jrb = np.array([Wm[i][:3, 3] for i in range(NB)]); Rrb = np.array([Wm[i][:3, :3] for i in range(NB)])
        J = {}
        hip = hip_raw * S; hip[0] = 0
        J['Bip01'] = hip; J['Bip01_Pelvis'] = hip
        J['Bip01_Spine'] = head('spine04'); J['Bip01_Spine1'] = head('spine02'); J['Bip01_Spine2'] = head('spine01')
        J['Bip01_Neck'] = head('neck01'); J['Bip01_Head'] = head('neck03')
        FT = {}
        for s in 'LR':
            e = '.' + s
            J[f'Bip01_{s}_Thigh'] = head('upperleg01' + e); J[f'Bip01_{s}_Calf'] = head('lowerleg01' + e); J[f'Bip01_{s}_Foot'] = head('foot' + e)
            J[f'Bip01_{s}_Toe0'] = (head('toe1-1' + e) + head('toe3-1' + e) + head('toe5-1' + e)) / 3
            J[f'Bip01_{s}_Clavicle'] = head('clavicle' + e); J[f'Bip01_{s}_UpperArm'] = head('upperarm01' + e)
            J[f'Bip01_{s}_Forearm'] = head('lowerarm01' + e); J[f'Bip01_{s}_Hand'] = head('wrist' + e)
            for k in range(5):
                for j in range(3): J[f'Bip01_{s}_Finger{k}' + ('' if j == 0 else str(j))] = head(f'finger{k + 1}-{j + 1}{e}')
                FT[f'Bip01_{s}_Finger{k}2'] = tail(f'finger{k + 1}-3{e}')
            J[f'Bip01_{s}Eye'] = head('eye' + e); J[f'Bip01_{s}EyeBlinkTop'] = tail('orbicularis03' + e)
        for n in names:
            if n not in J: J[n] = J['Bip01_Head'] + (Jrb[idx[n]] - Jrb[idx['Bip01_Head']])
        self.J = J; self.FT = FT
        self.Jn = np.array([J[n] for n in names])
        A = {n: np.eye(3) for n in names}
        for s in 'LR':
            b = lambda k: f'Bip01_{s}_{k}'
            for a_, c_ in (('UpperArm', 'Forearm'), ('Forearm', 'Hand'), ('Thigh', 'Calf'), ('Calf', 'Foot')):
                A[b(a_)] = arc(Jrb[idx[b(c_)]] - Jrb[idx[b(a_)]], J[b(c_)] - J[b(a_)])
            Frb = frame(Jrb[idx[b('Finger2')]] - Jrb[idx[b('Hand')]], Jrb[idx[b('Finger1')]] - Jrb[idx[b('Finger4')]])
            Fmh = frame(J[b('Finger2')] - J[b('Hand')], J[b('Finger1')] - J[b('Finger4')])
            A[b('Hand')] = Fmh @ Frb.T
            for k in range(5):
                prev = A[b('Hand')]; chain = [b(f'Finger{k}'), b(f'Finger{k}1'), b(f'Finger{k}2')]
                for i, n in enumerate(chain):
                    drb = Jrb[idx[chain[i + 1]]] - Jrb[idx[n]] if i < 2 else Rrb[idx[n]][:, 0]
                    dmh = J[chain[i + 1]] - J[n] if i < 2 else FT[n] - J[n]
                    prev = arc(prev @ unit(drb), dmh) @ prev; A[n] = prev
            A[b('Foot')] = yaw(Jrb[idx[b('Toe0')]] - Jrb[idx[b('Foot')]], J[b('Toe0')] - J[b('Foot')]); A[b('Toe0')] = A[b('Foot')]
        self.Rb = np.array([A[n] @ Rrb[idx[n]] for n in names])

    def rb_of(self, n):
        if n not in self.MHB: return None
        s = n[-1] if n[-2:] in ('.L', '.R') else ''
        b = n[:-2] if s else n
        if b in ('root', 'spine05', 'pelvis'): return 'Bip01_Pelvis'
        if b in ('spine04', 'spine03'): return 'Bip01_Spine'
        if b == 'spine02': return 'Bip01_Spine1'
        if b in ('spine01', 'breast'): return 'Bip01_Spine2'
        if b in ('neck01', 'neck02'): return 'Bip01_Neck'
        if b in ('clavicle', 'shoulder01'): return f'Bip01_{s}_Clavicle'
        if b.startswith('upperarm'): return f'Bip01_{s}_UpperArm'
        if b.startswith('lowerarm'): return f'Bip01_{s}_Forearm'
        if b == 'wrist' or b.startswith('metacarpal'): return f'Bip01_{s}_Hand'
        m = re.match(r'finger(\d)-(\d)$', b)
        if m: return f'Bip01_{s}_Finger{int(m[1]) - 1}' + ('' if m[2] == '1' else str(int(m[2]) - 1))
        if b.startswith('upperleg'): return f'Bip01_{s}_Thigh'
        if b.startswith('lowerleg'): return f'Bip01_{s}_Calf'
        if b == 'foot': return f'Bip01_{s}_Foot'
        if b.startswith('toe'): return f'Bip01_{s}_Toe0'
        if b == 'eye': return f'Bip01_{s}Eye'
        if b == 'orbicularis03': return f'Bip01_{s}EyeBlinkTop'
        return 'Bip01_Head'

    def dense_weights(self, groups, gv, gi, gw, nv):
        """Gewichte eines Teils (MakeHuman-Gruppen) als Tabelle Punkte × 81 Biped-Knochen."""
        Wd = np.zeros((nv, NB), np.float32)
        col = np.array([self.idx[self.rb_of(g)] if self.rb_of(g) else -1 for g in groups])
        gc = col[gi]; ok = gc >= 0
        np.add.at(Wd, (gv[ok], gc[ok]), gw[ok])
        empty = Wd.sum(1) < 1e-5; Wd[empty, self.idx['Bip01_Head']] = 1
        return Wd / Wd.sum(1, keepdims=True)

def top4(W):
    order = np.argsort(-W, axis=1)[:, :4]; w4 = np.take_along_axis(W, order, 1)
    w4 = w4 / w4.sum(1, keepdims=True); order = np.where(w4 > 0, order, 0)
    return order.astype(np.uint8), w4.astype(np.float32)

def write_glb(path, sk, fid, prims, mats, terra):
    """prims: Liste {pos, nrm, uv, W (dicht) oder (ji, jw), idx} in der Reihenfolge von mats."""
    buf = bytearray(); views = []; accs = []
    def acc(arr, ctype, atype, target=None, minmax=False):
        while len(buf) % 4: buf.append(0)
        b = np.ascontiguousarray(arr).tobytes(); v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b)}
        if target: v['target'] = target
        views.append(v); buf.extend(b)
        a = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(arr), 'type': atype}
        if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    ibm = np.zeros((NB, 4, 4), np.float32)
    for i in range(NB):
        M = np.eye(4); M[:3, :3] = sk.Rb[i].T; M[:3, 3] = -sk.Rb[i].T @ sk.Jn[i]; ibm[i] = M.T
    nodes = []
    for i, n in enumerate(sk.names):
        pi = sk.parent[i]
        if pi < 0: R = sk.Rb[i]; t = sk.Jn[i]
        else: R = sk.Rb[pi].T @ sk.Rb[i]; t = sk.Rb[pi].T @ (sk.Jn[i] - sk.Jn[pi])
        nd = {'name': n, 'translation': [round(float(x), 6) for x in t], 'rotation': [round(float(x), 6) for x in mat_to_quat(R)]}
        if sk.ref['nodes'][i].get('children'): nd['children'] = sk.ref['nodes'][i]['children']
        nodes.append(nd)
    nodes.append({'name': fid, 'mesh': 0, 'skin': 0})
    a_ibm = acc(ibm, 5126, 'MAT4')
    primitives = []; tris = 0; verts = 0
    for mi, q in enumerate(prims):
        pos = q['pos'].astype(np.float32); ind = q['idx'].reshape(-1)
        ji, jw = top4(q['W']) if 'W' in q else (q['ji'], q['jw'])
        nrm = q['nrm'] / (np.linalg.norm(q['nrm'], axis=1, keepdims=True) + 1e-12)
        at = {'POSITION': acc(pos, 5126, 'VEC3', 34962, True), 'NORMAL': acc(nrm.astype(np.float32), 5126, 'VEC3', 34962),
              'TEXCOORD_0': acc(q['uv'].astype(np.float32), 5126, 'VEC2', 34962),
              'JOINTS_0': acc(ji, 5121, 'VEC4', 34962), 'WEIGHTS_0': acc(jw, 5126, 'VEC4', 34962)}
        big = len(pos) > 65535
        primitives.append({'attributes': at, 'indices': acc(ind.astype(np.uint32 if big else np.uint16), 5125 if big else 5123, 'SCALAR', 34963), 'material': mi})
        tris += len(ind) // 3; verts += len(pos)
    terra = dict(terra, triangles=tris, vertices=verts, bones=NB)
    g = {'asset': {'version': '2.0', 'generator': 'TERRA avatar-build (MakeHuman → Biped, Kleidung als Schalen)'}, 'extras': {'terra': terra}, 'scene': 0, 'scenes': [{'nodes': [0, NB]}], 'nodes': nodes,
         'meshes': [{'name': fid, 'primitives': primitives}], 'materials': mats, 'skins': [{'joints': list(range(NB)), 'skeleton': 0, 'inverseBindMatrices': a_ibm}],
         'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    jb = json.dumps(g, separators=(',', ':')).encode(); jb += b' ' * (-len(jb) % 4)
    while len(buf) % 4: buf.append(0)
    with open(path, 'wb') as f:
        f.write(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(jb) + 8 + len(buf)) + struct.pack('<I', len(jb)) + b'JSON' + jb + struct.pack('<I', len(buf)) + b'BIN\x00' + bytes(buf))
    return terra
