"""Baut eine Figur mit MakeHuman (MPFB) in Blender und schreibt Rohdaten für den Umbau auf das TERRA-Skelett.

Aufruf:  python3 -I mh_build.py <variante.json> <ausgabeordner> [--render]
Ausgabe: raw.npz (Netze, Gewichte, Knochen) + raw.json (Teile, Texturen) und optional Vorschaubilder.
"""
import sys, os, json, glob, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mh_common import enable_mpfb, svc

cfg = json.load(open(sys.argv[1])); out = sys.argv[2]; RENDER = '--render' in sys.argv
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
enable_mpfb()
Human = svc('mpfb.services.humanservice', 'HumanService')
Target = svc('mpfb.services.targetservice', 'TargetService')
Loc = svc('mpfb.services.locationservice', 'LocationService')
DATA = Loc.get_user_data()
TROOT = Loc.get_mpfb_data('targets')

macro = Target.get_default_macro_info_dict()
for k, v in cfg.get('macro', {}).items():
    if k == 'race': macro['race'].update(v)
    else: macro[k] = v
base = Human.create_human(macro_detail_dict=macro)
for name, w in cfg.get('targets', {}).items():
    hits = glob.glob(os.path.join(TROOT, '**', name + '.target.gz'), recursive=True)
    if not hits: print('ZIEL FEHLT', name); continue
    Target.load_target(base, hits[0], weight=w)
Target.bake_targets(base)

def asset(kind, name):
    d = os.path.join(DATA, kind, name)
    f = glob.glob(os.path.join(d, '*.mhclo')) + glob.glob(os.path.join(d, '*.mhmat'))
    return d, f[0]

skin_dir = os.path.join(DATA, 'skins', cfg['skin'])
Human.set_character_skin(glob.glob(skin_dir + '/*.mhmat')[0], base, skin_type='GAMEENGINE')
rig = Human.add_builtin_rig(base, 'default')

parts = [{'name': 'skin', 'kind': 'skin', 'obj': base, 'dir': skin_dir}]
def add(kind, name, atype):
    d, f = asset(kind, name)
    o = Human.add_mhclo_asset(f, base, asset_type=atype, material_type='GAMEENGINE', subdiv_levels=0)
    parts.append({'name': name, 'kind': atype.lower(), 'obj': o, 'dir': d})
add('eyes', 'low-poly', 'Eyes')
add('eyebrows', cfg['brows'], 'Eyebrows')
add('eyelashes', cfg['lashes'], 'Eyelashes')
if cfg.get('teeth', 'teeth_base'): add('teeth', cfg.get('teeth', 'teeth_base'), 'Teeth')
if cfg.get('hair'): add('hair', cfg['hair'], 'Hair')
for c in cfg['clothes']: add('clothes', c, 'Clothes')
# Augenfarbe: Bild im Augenmaterial tauschen (für die Vorschau; die Textur selbst kommt später aus raw.json)
EYE = os.path.join(DATA, 'eyes', 'materials', cfg.get('eye', 'brown') + '_eye.png')
for p_ in parts:
    if p_['kind'] == 'eyes':
        p_['eyetex'] = EYE
        for sl in p_['obj'].material_slots:
            for n in (sl.material.node_tree.nodes if sl.material and sl.material.node_tree else []):
                if n.type == 'TEX_IMAGE': n.image = bpy.data.images.load(EYE)

def mhmat(d):
    info = {}
    for f in glob.glob(d + '/*.mhmat'):
        for line in open(f, encoding='utf-8', errors='replace'):
            p = line.strip().split(None, 1)
            if len(p) == 2 and p[0] in ('diffuseTexture', 'normalmapTexture', 'specularmapTexture', 'diffuseColor', 'transparencymapTexture'):
                info.setdefault(p[0], p[1] if p[0] == 'diffuseColor' else os.path.join(d, p[1]))
    return info

# ── Netze auswerten: Masken anwenden (verdeckte Haut, Hilfsgeometrie weg), Skelett und Glättung aus
dg = bpy.context.evaluated_depsgraph_get()
arrays = {}; meta = {'parts': [], 'config': cfg}
for p in parts:
    o = p['obj']
    for m in o.modifiers:
        if m.type in ('ARMATURE', 'SUBSURF'): m.show_viewport = False
# Verfeinern (Catmull-Clark) nach den Masken: glattere Umrisse, feinere Schnittkanten für die Kleidung
for p in parts:
    lv_ = cfg.get('subdiv', 0) if p['kind'] == 'skin' else cfg.get('subdiv_clothes', 0) if p['kind'] == 'clothes' else 0
    if lv_:
        m = p['obj'].modifiers.new('terra_sub', 'SUBSURF'); m.levels = lv_; m.render_levels = lv_; m.show_viewport = True
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
for p in parts:
    o = p['obj']; ev = o.evaluated_get(dg); me = ev.to_mesh()
    me.calc_loop_triangles()
    nv = len(me.vertices); nl = len(me.loops); nt = len(me.loop_triangles)
    co = np.zeros(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    W = np.array(ev.matrix_world, np.float64)
    co = (co @ W[:3, :3].T + W[:3, 3]).astype(np.float32)
    lv = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
    ln = np.zeros(nl * 3, np.float32); me.corner_normals.foreach_get('vector', ln); ln = (ln.reshape(-1, 3) @ W[:3, :3].T).astype(np.float32)
    uv = np.zeros(nl * 2, np.float32)
    if me.uv_layers.active: me.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    tl = np.zeros(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
    names = [g.name for g in o.vertex_groups]
    gi = []; gw = []; gv = []
    for v in me.vertices:
        for g in v.groups:
            if g.weight > 1e-4: gv.append(v.index); gi.append(g.group); gw.append(g.weight)
    k = p['name']
    arrays[k + '/co'] = co; arrays[k + '/lv'] = lv; arrays[k + '/ln'] = ln; arrays[k + '/uv'] = uv; arrays[k + '/tl'] = tl
    arrays[k + '/gv'] = np.array(gv, np.int32); arrays[k + '/gi'] = np.array(gi, np.int32); arrays[k + '/gw'] = np.array(gw, np.float32)
    meta['parts'].append({'name': k, 'kind': p['kind'], 'groups': names, 'tex': ({'diffuseTexture': p['eyetex']} if 'eyetex' in p else mhmat(p['dir'])), 'verts': nv, 'tris': nt})
    print('TEIL', k, p['kind'], nv, 'Punkte', nt, 'Dreiecke')
    ev.to_mesh_clear()

# ── Knochen (Welt, Ruhelage)
bones = {}
Wr = np.array(rig.matrix_world, np.float64)
for b in rig.data.bones:
    h = Wr[:3, :3] @ np.array(b.head_local) + Wr[:3, 3]; t = Wr[:3, :3] @ np.array(b.tail_local) + Wr[:3, 3]
    bones[b.name] = {'head': h.tolist(), 'tail': t.tolist(), 'parent': b.parent.name if b.parent else None}
meta['bones'] = bones
np.savez_compressed(os.path.join(out, 'raw.npz'), **arrays)
json.dump(meta, open(os.path.join(out, 'raw.json'), 'w'), indent=1)

if RENDER:
    for p in parts:
        for m in p['obj'].modifiers:
            if m.type == 'SUBSURF': m.show_viewport = False; m.show_render = False
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SPP', '20')); sc.cycles.use_denoising = False
    sc.cycles.device = 'CPU'; sc.render.threads_mode = 'AUTO'; sc.cycles.max_bounces = 2; sc.render.film_transparent = False
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.68, 0.78, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.2; sun.data.angle = 0.2
    sun.rotation_euler = (math.radians(58), 0, math.radians(-38)); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    def shot(name, pos, look, lens, res):
        cam.location = pos; cam.data.lens = lens
        d = np.array(look) - np.array(pos)
        from mathutils import Vector
        cam.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler()
        sc.render.resolution_x, sc.render.resolution_y = res; sc.render.filepath = os.path.join(out, name); sc.render.image_settings.file_format = 'JPEG'
        bpy.ops.render.render(write_still=True)
    eye = np.array(bones['eye.L']['head']); eye[0] = 0
    shot('vorschau-gesicht.jpg', (0.16, eye[1] - 0.62, eye[2] + 0.01), (0, eye[1], eye[2] - 0.035), 70, (440, 520))
    shot('vorschau-ganz.jpg', (0.9, -3.4, 1.15), (0, 0, 0.88), 60, (400, 760))
    if '--back' in sys.argv: shot('vorschau-hinten.jpg', (-1.0, 3.3, 1.3), (0, 0, 0.9), 60, (400, 760))
print('FERTIG', out)
