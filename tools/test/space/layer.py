# Schnittstelle für Ebenen (darauf baut der Agent „live“): addLayer, ctx in update, bodyFrame – auf der Karte und im Flug.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spacelib import *
URL = ORBIT
pump = "for (let k = 0; k < N; k++) { a.step(0.1); await new Promise(r => setTimeout(r, 30)); }"
ADD = js("""(async () => { const a = __terra, c = a.cosmos, THREE = await import('/vendor/three.min.js'), g = await import('/src/render/globe.js');
  a.enterCosmos(); let N = 8; """ + pump + """
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff3020, roughness: 0.6 }));
  c.scene.add(mesh);
  const T = window.__layerTest = { calls: 0, keys: null, last: null };
  c.addLayer({ name: 'test',
    update(ctx) { T.calls++; T.keys = Object.keys(ctx).sort(); const p = c.aboveEarth(47.37, 8.54, 1.2e6);
      const ang = ctx.place(mesh, p, 3e5);
      // bodyFrame: Zürich über das körperfeste System in die Szene drehen und mit toScene vergleichen
      const f = c.bodyFrame('earth'), d = g.dirFromLatLon(47.37, 8.54, new THREE.Vector3()).multiplyScalar(f.radius).applyQuaternion(f.quaternion).add(f.position);
      const q = ctx.toScene(c.aboveEarth(47.37, 8.54, 0), new THREE.Vector3());
      T.last = { mode: ctx.mode, lg: +ctx.lg.toFixed(2), ang: +ang.toFixed(1), cam: Array.isArray(ctx.cameraPos) || ArrayBuffer.isView(ctx.cameraPos), frameErr: +(d.distanceTo(q) / f.radius).toExponential(1), fade: ctx.fade(6, 9), unit: typeof ctx.unit }; },
    labels(l) { l.push('Testkörper', c.aboveEarth(47.37, 8.54, 1.2e6), null, 9); } });
  N = 6; """ + pump + """ return { ...T, labels: c.labels.map(l => l.name) }; })()""")
STEPS = READY + [TEX, ADD, shot(f'layer-{Q}-1-map'),
  js("(async () => { const a = __terra, c = a.cosmos, T = window.__layerTest; a.setCosmosMode('flight'); let N = 12; " + pump + " return { calls: T.calls, last: T.last, labels: c.labels.map(l => l.name) }; })()"), shot(f'layer-{Q}-2-flight'),
  js("(async () => { const a = __terra, c = a.cosmos, T = window.__layerTest; c.flyTo('earth'); let n = 0; while (c.flight.auto && n++ < 300) { a.step(0.1); await new Promise(r => setTimeout(r, 15)); } let N = 5; " + pump + " return { last: T.last, alt: Math.round(c.flight.near.alt / 1000) }; })()"), shot(f'layer-{Q}-3-near'),
]
