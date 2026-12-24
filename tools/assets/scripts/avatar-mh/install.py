"""Legt eine gebaute Figur in die Bibliothek und trägt sie ins Manifest ein.
Aufruf: python3 -I avatar_install.py <bau-ordner> <projekt> <figur-id> <angaben.json>"""
import sys, os, json, shutil, cv2
src, root, fid, info = sys.argv[1:5]
info = json.load(open(info))
lib = os.path.join(root, 'app/assets/library/avatar'); dst = os.path.join(lib, fid); os.makedirs(dst, exist_ok=True)
files = {}
for f in sorted(os.listdir(src)):
    if f == 'build.json': continue
    shutil.copyfile(os.path.join(src, f), os.path.join(dst, f))
    slot = 'model' if f == 'model.glb' else f.rsplit('.', 1)[0]
    e = {'path': f'{fid}/{f}', 'bytes': os.path.getsize(os.path.join(dst, f))}
    if f.endswith('.jpg'): im = cv2.imread(os.path.join(dst, f), cv2.IMREAD_UNCHANGED); e['width'] = im.shape[1]; e['height'] = im.shape[0]
    files[slot] = e
mp = os.path.join(lib, 'manifest.json'); m = json.load(open(mp))
build = json.load(open(os.path.join(src, 'build.json')))
item = {'id': fid, 'kind': 'model', 'title': info['title'], 'license': info['license'], 'author': info['author'], 'source': info['source'], 'files': files,
        'note': info['note'], 'meta': {'sex': 'f', 'motion': 'motion-f', 'build': 'makehuman', 'height': build['terra']['height'], 'triangles': build['terra']['triangles'], 'parts': info['parts']}}
m['items'] = [i for i in m['items'] if i['id'] != fid]
pos = max(k for k, i in enumerate(m['items']) if i['id'].startswith('human-')) + 1
m['items'].insert(pos, item)
json.dump(m, open(mp, 'w'), indent=1, ensure_ascii=False)
print(fid, 'eingetragen:', len(files), 'Dateien,', sum(f['bytes'] for f in files.values()) // 1024, 'KB')
