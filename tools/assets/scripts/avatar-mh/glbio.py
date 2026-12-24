"""Kleines GLB-Lesen/Schreiben mit numpy (nur was der Avatar-Bau braucht)."""
import json, struct
import numpy as np
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def read_glb(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'glTF'
    jl = struct.unpack_from('<I', b, 12)[0]
    js = json.loads(b[20:20 + jl].decode('utf-8'))
    off = 20 + jl
    bl = struct.unpack_from('<I', b, off)[0] if off < len(b) else 0
    return js, b[off + 8:off + 8 + bl]
def accessor(js, bin_, i):
    a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]
    dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride', 0)
    if stride and stride != dt.itemsize * n:
        out = np.zeros((a['count'], n), dt)
        for k in range(a['count']): out[k] = np.frombuffer(bin_, dt, n, start + k * stride)
    else: out = np.frombuffer(bin_, dt, a['count'] * n, start).reshape(a['count'], n).copy()
    if a.get('normalized'):
        out = out.astype(np.float32) / {np.uint8: 255, np.uint16: 65535, np.int8: 127, np.int16: 32767}[dt.type]
    return out
def node_local(n):
    if 'matrix' in n: return np.array(n['matrix'], np.float64).reshape(4, 4).T
    T = np.eye(4); t = n.get('translation', [0, 0, 0]); r = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1])
    T[:3, :3] = quat_to_mat(r) * np.array(s)[None, :]; T[:3, 3] = t
    return T
def quat_to_mat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]], np.float64)
def mat_to_quat(m):
    t = m[0, 0] + m[1, 1] + m[2, 2]
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, 0.25 * s]
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]: s = np.sqrt(1 + m[0, 0] - m[1, 1] - m[2, 2]) * 2; q = [0.25 * s, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s, (m[2, 1] - m[1, 2]) / s]
    elif m[1, 1] > m[2, 2]: s = np.sqrt(1 + m[1, 1] - m[0, 0] - m[2, 2]) * 2; q = [(m[0, 1] + m[1, 0]) / s, 0.25 * s, (m[1, 2] + m[2, 1]) / s, (m[0, 2] - m[2, 0]) / s]
    else: s = np.sqrt(1 + m[2, 2] - m[0, 0] - m[1, 1]) * 2; q = [(m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, 0.25 * s, (m[1, 0] - m[0, 1]) / s]
    q = np.array(q); return q / np.linalg.norm(q)
def world_matrices(js):
    nodes = js['nodes']; parent = [-1] * len(nodes)
    for i, n in enumerate(nodes):
        for c in n.get('children', []): parent[c] = i
    W = [None] * len(nodes)
    def w(i):
        if W[i] is None: W[i] = node_local(nodes[i]) if parent[i] < 0 else w(parent[i]) @ node_local(nodes[i])
        return W[i]
    for i in range(len(nodes)): w(i)
    return W, parent
