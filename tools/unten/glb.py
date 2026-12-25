#!/usr/bin/env python3
"""Liest GLB-Dateien als reine Daten (auch mit Meshopt-Packung), ohne fremden Code auszuführen.
glb.py liste <Dateien…>   Maße, Dreiecke, Bilder"""
import base64, io, json, re, struct, sys
import numpy as np
from PIL import Image

def bytes_von(pfad):
    b = open(pfad, 'rb').read()
    if pfad.endswith('.js'):
        m = max(re.findall(rb'[A-Za-z0-9+/=]{2000,}', b), key=len); b = base64.b64decode(m)
    return b
def dezig(v): return (v >> 1) ^ -(v & 1)
def meshopt_attr(src, n, st):
    ver = src[0] & 15; assert src[0] & 0xf0 == 0xa0 and ver == 0, ('Fassung', src[0]); out = np.zeros((n, st), np.uint8); base = np.frombuffer(src[len(src) - st:], np.uint8).astype(np.int64).copy(); mb = min((0x2000 // st) & ~15, 256); o = 1
    for e0 in range(0, n, mb):
        c = min(n - e0, mb); g = (c + 15) >> 4; hb = (g + 3) >> 2; D = np.zeros((st, g * 16), np.int64)
        for b in range(st):
            h = o; o += hb
            for k in range(g):
                m = (src[h + (k >> 2)] >> ((k & 3) << 1)) & 3
                if m == 0: continue
                if m == 3: D[b, k * 16:k * 16 + 16] = np.frombuffer(src[o:o + 16], np.uint8); o += 16; continue
                s0 = o; o += 4 if m == 1 else 8
                for q in range(16):
                    if m == 1: d = (src[s0 + (q >> 2)] >> (6 - ((q & 3) << 1))) & 3; voll = d == 3
                    else: d = (src[s0 + (q >> 1)] >> (0 if q & 1 else 4)) & 15; voll = d == 15
                    if voll: d = src[o]; o += 1
                    D[b, k * 16 + q] = d
        Z = (D >> 1) ^ -(D & 1); A = (base[:, None] + np.cumsum(Z[:, :c], axis=1)) & 255; out[e0:e0 + c] = A.T; base = A[:, -1].copy()
    return out
def meshopt_tri(src, cnt):
    assert src[0] in (0xe0, 0xe1), src[0]; T = cnt // 3; co = 1; do = 1 + T; aux = len(src) - 16; nx = 0; la = 0; ef = [0] * 32; vf = [0] * 16; out = []
    def leb():
        nonlocal do
        n = 0; s = 0
        while True:
            b = src[do]; do += 1; n |= (b & 127) << s; s += 7
            if b < 128: return n
    def idx():
        nonlocal la
        la = (la + dezig(leb())) & 0xffffffff; return la
    def pv(x): vf.insert(0, x); vf.pop()
    def pe(a, b): ef.insert(0, a); ef.insert(0, b); del ef[32:]
    for i in range(T):
        code = src[co]; co += 1; b0 = code >> 4; b1 = code & 15
        if b0 < 15:
            a, b = ef[b0 * 2], ef[b0 * 2 + 1]
            if b1 == 0: c = nx; nx += 1; pv(c)
            elif b1 < 13: c = vf[b1]
            elif b1 == 13: la -= 1; c = la; pv(c)
            elif b1 == 14: la += 1; c = la; pv(c)
            else: c = idx(); pv(c)
            pe(b, c); pe(c, a)
        else:
            if b1 < 14:
                e = src[aux + b1]; z, w = e >> 4, e & 15; a = nx; nx += 1
                if z == 0: b = nx; nx += 1
                else: b = vf[z - 1]
                if w == 0: c = nx; nx += 1
                else: c = vf[w - 1]
                pv(a)
                if z == 0: pv(b)
                if w == 0: pv(c)
            else:
                e = src[do]; do += 1
                if e == 0: nx = 0
                z, w = e >> 4, e & 15
                if b1 == 14: a = nx; nx += 1
                else: a = idx()
                if z == 0: b = nx; nx += 1
                elif z == 15: b = idx()
                else: b = vf[z - 1]
                if w == 0: c = nx; nx += 1
                elif w == 15: c = idx()
                else: c = vf[w - 1]
                pv(a)
                if z in (0, 15): pv(b)
                if w in (0, 15): pv(c)
            pe(a, b); pe(b, c); pe(c, a)
        out += [a, b, c]
    return np.array(out, np.uint32)
def okta(a, bits):
    n = a.shape[1]; v = a.astype(np.float64); one = v[:, 2:3]; x = v[:, 0] / one[:, 0]; y = v[:, 1] / one[:, 0]; z = 1 - np.abs(x) - np.abs(y); t = np.maximum(-z, 0); x = x + np.where(x >= 0, -t, t); y = y + np.where(y >= 0, -t, t); q = np.stack([x, y, z], 1); q /= np.linalg.norm(q, axis=1, keepdims=True); r = a.copy(); r[:, :3] = np.round(q * ((1 << (bits - 1)) - 1)); return r

ART = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; ZAHL = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
class Glb:
    def __init__(self, b):
        assert b[:4] == b'glTF'; n = struct.unpack('<I', b[8:12])[0]; o = 12; self.bin = b''
        while o < n:
            l, t = struct.unpack('<II', b[o:o + 8]); d = b[o + 8:o + 8 + l]; o += 8 + l
            if t == 0x4E4F534A: self.j = json.loads(d)
            elif t == 0x004E4942: self.bin = d
        self.V = {}
    def sicht(self, i):
        if i in self.V: return self.V[i]
        v = self.j['bufferViews'][i]; x = v.get('extensions', {}).get('EXT_meshopt_compression') or v.get('extensions', {}).get('KHR_meshopt_compression')
        if x:
            s = self.bin[x.get('byteOffset', 0):x.get('byteOffset', 0) + x['byteLength']]; st = x['byteStride']
            if x['mode'] == 'ATTRIBUTES':
                a = meshopt_attr(s, x['count'], st); f = x.get('filter', 'NONE')
                if f == 'OCTAHEDRAL': a = (okta(a.view(np.int8), 8).view(np.uint8) if st == 4 else okta(a.copy().view(np.int16).reshape(-1, 4), 16).view(np.uint8).reshape(-1, 8))
                elif f != 'NONE': raise ValueError(f)
                r = a.tobytes()
            elif x['mode'] == 'TRIANGLES': t = meshopt_tri(s, x['count']); r = t.astype(np.uint16 if st == 2 else np.uint32).tobytes()
            else: raise ValueError(x['mode'])
        else: r = self.bin[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        self.V[i] = r; return r
    def feld(self, i):
        a = self.j['accessors'][i]; v = self.j['bufferViews'][a['bufferView']]; d = ART[a['componentType']]; k = ZAHL[a['type']]; st = v.get('byteStride') or d().itemsize * k; b = self.sicht(a['bufferView']); o = a.get('byteOffset', 0); n = a['count']; w = d().itemsize; q = np.frombuffer(b, np.uint8); I = (np.arange(n)[:, None] * st + o + np.arange(w * k)[None]); r = q[I].copy().view(d).reshape(n, k)
        if a.get('normalized'): m = np.iinfo(d).max; r = np.maximum(r.astype(np.float32) / m, -1)
        return r
    def bild(self, i):
        t = self.j['textures'][i]; s = t.get('source'); s = t.get('extensions', {}).get('EXT_texture_webp', {}).get('source', s); m = self.j['images'][s]; return Image.open(io.BytesIO(self.sicht(m['bufferView'])))
    def teile(self):
        """[(P, N, UV, I, Werkstoffnummer)] in Weltlage"""
        out = []
        def lauf(n, M):
            q = self.j['nodes'][n]; m = np.eye(4)
            if 'matrix' in q: m = np.array(q['matrix'], float).reshape(4, 4).T
            else:
                x, y, z, w = q.get('rotation', [0, 0, 0, 1]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]); m[:3, :3] = R * np.array(q.get('scale', [1, 1, 1])); m[:3, 3] = q.get('translation', [0, 0, 0])
            M = M @ m
            if 'mesh' in q:
                for p in self.j['meshes'][q['mesh']]['primitives']:
                    A = p['attributes']; P = self.feld(A['POSITION']).astype(np.float64); P = P @ M[:3, :3].T + M[:3, 3]; N = self.feld(A['NORMAL']).astype(np.float64) if 'NORMAL' in A else None
                    if N is not None: N = N @ np.linalg.inv(M[:3, :3]); N /= np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))
                    U = self.feld(A['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in A else np.zeros((len(P), 2)); I = self.feld(p['indices']).reshape(-1, 3).astype(np.int64) if 'indices' in p else np.arange(len(P)).reshape(-1, 3)
                    if np.linalg.det(M[:3, :3]) < 0: I = I[:, ::-1]
                    mt = p.get('material'); tr = None
                    if mt is not None:
                        W = self.j['materials'][mt]; bt = W.get('pbrMetallicRoughness', {}).get('baseColorTexture', {}); tr = bt.get('extensions', {}).get('KHR_texture_transform')
                    if tr: s = np.array(tr.get('scale', [1, 1])); o = np.array(tr.get('offset', [0, 0])); U = U * s + o
                    out.append((P, N, U, I, mt))
            for c in q.get('children', []): lauf(c, M)
        for n in self.j['scenes'][self.j.get('scene', 0)]['nodes']: lauf(n, np.eye(4))
        return out

if __name__ == '__main__':
    for f in sys.argv[2:]:
        try:
            g = Glb(bytes_von(f)); T = g.teile(); P = np.concatenate([t[0] for t in T]); lo, hi = P.min(0), P.max(0); kant = np.concatenate([np.linalg.norm(t[0][t[3][:, 0]] - t[0][t[3][:, 1]], axis=1) for t in T]); print(f.split('/')[-1].ljust(28), 'Dreiecke', str(sum(len(t[3]) for t in T)).ljust(6), 'Stoffe', len(g.j.get('materials', [])), 'Maße', '×'.join(f'{x:.2f}' for x in hi - lo), 'unten', f'{lo[1]:.2f}', 'längste Kante', f'{kant.max():.2f}', '|', ', '.join(f"{g.bild(i).size[0]}" for i in range(len(g.j.get('textures', [])))))
        except Exception as e: print(f.split('/')[-1], 'FEHLER', type(e).__name__, e)
