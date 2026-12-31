// Die Bühne zu einem Mitschnitt: Was Blender braucht, um dieselbe Szene noch einmal zu rechnen (tools/blender). Bodenhöhen rund um den Weg der Kamera, Wasserstand, Turm, Sonne und
// die Lage der Muschel zu jeder Zeile. Nur Zahlen: keine Fotos, kein Ton, kein Spielstand. TERRA selbst liest daran vorbei; die Datei lässt sich weiter als Film laden.
import { atmo } from '../render/atmosphere.js';
import { lage } from './fischerin.js';
import { SPALTEN } from './mitschnitt.js';

const r3 = (x) => Math.round(x * 1000) / 1000, r5 = (x) => Math.round(x * 1e5) / 1e5, S = (n) => SPALTEN.indexOf(n);
export function buehne(app, A, n = 129) {
  const aussen = A.Z.filter((z) => !z[S('klein')]), Z = aussen.length ? aussen : A.Z, X = Z.map((z) => z[S('kx')]), Y = Z.map((z) => z[S('kz')]), lo = [Math.min(...X), Math.min(...Y)], hi = [Math.max(...X), Math.max(...Y)], weit = Math.min(420, Math.max(110, hi[0] - lo[0] + 100, hi[1] - lo[1] + 100)), s = weit / (n - 1), x0 = (lo[0] + hi[0]) / 2 - weit / 2, z0 = (lo[1] + hi[1]) / 2 - weit / 2, h = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h.push(r3(app.world.ground(x0 + i * s, z0 + j * s))); const b = app.infinity.fischerin.b, E = app.world.env?.state || {}, d = E.sunDir || E.lightDir || { x: 0.4, y: 0.6, z: 0.4 };
  return { v: 1, grund: { x0: r3(x0), z0: r3(z0), s: r5(s), n, h }, meer: r3(atmo.uSee.value.x), turm: b ? [r3(b.x), r3(b.y), r3(b.z), r5(b.d)] : null, sonne: [r3(d.x), r3(d.y), r3(d.z)], nacht: r3(E.night || 0), muschel: A.Z.map((z) => { const l = lage(z[S('tau')]); return [z[0], ...l.T.map(r5), ...l.R.map(r5)]; }) };
}
