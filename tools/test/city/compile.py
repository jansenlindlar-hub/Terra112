# Schneller Shader-Test: lädt die App nur bis zum Globus, baut dann ein Strukturmaterial und ein
# Lackmaterial, zeichnet je ein Dreieck damit und meldet Übersetzungsfehler (Konsole). Dauert Sekunden
# statt Minuten – vor jeder Weltprüfung laufen lassen:
#   PORT=8772 Q=medium python3 tools/test/t.py tools/test/city/compile.py      REGIONS=1 lädt zusätzlich die Schichten jeder Weltgegend
from common import *
Q = os.environ.get('Q', 'medium')
URL = HOST + '/?test&lang=de&q=' + Q
JS = """(async () => {
  const THREE = await import('/vendor/three.min.js');
  const M = await import('/src/render/materials.js');
  const a = __terra, r = a.engine.renderer, gl = r.getContext();
  const out = { tier: a.engine.tierId, pbr: M.isPBR() };
  const frame = { lat0: 47.37, lon0: 8.54 };
  const mats = { struct: M.createStructureMaterial({ engine: a.engine, frame, origin: { x: 100, z: 200 } }), paint: M.createPaintMaterial(), simple: M.createSimpleMaterial(), mark: M.createMarkingMaterial() };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 4));
  g.setAttribute('aWall', new THREE.Float32BufferAttribute([0, 0, 0, 64, 1, 0, 0, 64, 0, 1, 0, 64], 4));
  g.setAttribute('aMark', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  cam.position.set(0.3, 0.3, 3); scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1));
  const errs = [];
  const old = r.debug.onShaderError;
  r.debug.onShaderError = (gl2, program, vs, fs) => {
    for (const [n, sh] of [['vertex', vs], ['fragment', fs]]) {
      const log = gl2.getShaderInfoLog(sh);
      if (log && log.trim()) { const src = gl2.getShaderSource(sh).split('\\n'); const m = /ERROR: \\d+:(\\d+)/.exec(log); const ln = m ? +m[1] : 0;
        errs.push(n + ': ' + log.trim().slice(0, 600) + (ln ? ' >>> ' + src.slice(Math.max(0, ln - 3), ln + 1).join(' | ').slice(0, 500) : '')); }
    }
    const pl = gl2.getProgramInfoLog(program); if (pl && pl.trim()) errs.push('link: ' + pl.trim().slice(0, 300));
  };
  for (const [name, m] of Object.entries(mats)) {
    const mesh = new THREE.Mesh(g, m); scene.add(mesh);
    const before = errs.length;
    r.setRenderTarget(null); r.render(scene, cam);
    out[name] = errs.length === before ? 'ok' : 'FEHLER';
    scene.remove(mesh);
  }
  // Fahrzeuge: jede Geometrie einmal instanziert zeichnen
  const V = await import('/src/life/vehicles.js');
  out.vehicles = {};
  for (const fine of [true, false]) for (const spec of V.VEHICLES) {
    const vg = V.vehicleGeometry(spec, fine);
    vg.setAttribute('aDrive', new THREE.InstancedBufferAttribute(new Float32Array(2), 2));
    const vm = M.createPaintMaterial({ key: 'vehicle', skyOcc: true, vertexPars: V.VEHICLE_VERTEX_PARS, vertexBegin: V.VEHICLE_VERTEX_BEGIN, fragmentPars: V.VEHICLE_FRAGMENT_PARS, fragmentColor: V.VEHICLE_COLOR });
    const im = new THREE.InstancedMesh(vg, vm, 1); im.setMatrixAt(0, new THREE.Matrix4()); im.setColorAt(0, new THREE.Color('#888'));
    scene.add(im); const before = errs.length; r.render(scene, cam); scene.remove(im);
    out.vehicles[spec.id + (fine ? '' : '-fern')] = (errs.length === before ? '' : 'FEHLER ') + vg.attributes.position.count / 3;
  }
  r.debug.onShaderError = old;
  out.errors = errs;
  // Bibliothek: kurz warten, ob die Schichten ankommen
  const L = await import('/src/render/materials/city-library.js');
  for (let i = 0; i < 200 && L.cityLibrary.state === 'loading'; i++) await new Promise(r2 => setTimeout(r2, 100));
  out.library = { state: L.cityLibrary.state, style: L.cityLibrary.style, layers: L.cityLibrary.layers.length, size: L.cityLibrary.size, error: L.cityLibrary.error, glError: gl.getError() };
  if (REGIONS && M.isPBR()) {
    // jede Weltgegend: ihre Schichten laden und einmal damit zeichnen (prüft Bibliothek und Textur-Arrays, nicht das Aussehen)
    const S = await import('/src/data/build/styles.js');
    const places = { fr: [48.85, 2.35], uk: [51.5, -0.12], med: [41.9, 12.5], nordic: [59.33, 18.06], ee: [50.45, 30.5], na: [40.7, -74], latam: [-23.5, -46.6], mena: [30.04, 31.24], ssa: [6.5, 3.4], sa: [19.07, 72.87], ea: [35.68, 139.7], sea: [13.75, 100.5], oce: [-33.87, 151.2], ce: [47.37, 8.54] };
    out.regions = {};
    for (const [id, [lat, lon]] of Object.entries(places)) {
      L.ensureCityLibrary(r, S.styleFor(lat, lon), { size: a.engine.tierId === 'high' ? 1024 : 512, anisotropy: 4 });
      for (let i = 0; i < 600 && L.cityLibrary.state === 'loading'; i++) await new Promise(r2 => setTimeout(r2, 50));
      const mesh = new THREE.Mesh(g, mats.struct); scene.add(mesh); const before = errs.length; r.render(scene, cam); scene.remove(mesh);
      const e = gl.getError();
      out.regions[id] = L.cityLibrary.state === 'ready' && L.cityLibrary.style === id && !e && errs.length === before ? L.cityLibrary.layers.length : 'FEHLER ' + L.cityLibrary.state + ' ' + (L.cityLibrary.error || '') + ' gl ' + e;
    }
  }
  return out;
})()""".replace('REGIONS', 'true' if os.environ.get('REGIONS') else 'false')
STEPS = [('waitfn', "window.__terra && __terra.state === 'orbit'", 60000), ('js', JS)]
