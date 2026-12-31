// Als Tier unterwegs: jede Gestalt der Bibliothek (features/genesis/lebendig) kann die eigene Figur sein.
//
// Tiger, Wolf, Elefant, Adler, Drache: Körper, Fell und Knochen sind dieselben wie bei den Tieren der Welt, gezeichnet mit derselben Schar, hier mit einem einzigen Exemplar. Wer fliegt und keine Flügel hat, dem wachsen in der Luft
// welche; am Boden sind sie wieder weg. Die Schnittstelle ist die von index.js: root, update, setLook, height, dispose.

import * as THREE from '../../vendor/three.min.js';
import { ARTEN } from '../features/genesis/lebendig/arten.js';
import { Schar } from '../features/genesis/lebendig/schar.js';
import { wunschfigur } from '../features/genesis/lebendig/liste.js';
import { wunschArt } from '../features/genesis/lebendig/wunschart.js';
import { damp } from '../core/math.js';

/** Kann diese Art von Haus aus fliegen? 'flug': eigene Gestalt mit Schwingen · 'fest': Flügel gehören zum Leib · null: braucht welche */
const flugart = (id) => (id === 'spatz' || ARTEN[id]?.flug ? 'flug' : ARTEN[id]?.teile?.some(([n]) => n === 'fluegel') ? 'fest' : null);

export function createEcht({ id, engine, look = {}, quality }) {
  wunschfigur(id);  const root = new THREE.Group(); root.name = 'avatar'; const schar = new Schar({ engine, gruppe: root }), art = flugart(id); let luft = 0, nick = 0, roll = 0, dazu = 0, G0 = null;
  const self = {
    root, echt: id, height: 1, masstab: 1, suit: 'earth', scene: 'world', quality, look, figure: null, ground: null, disposed: false, thrust: 0, ready: Promise.resolve(), leibmass: { halb: 0.2, vorn: 0, hinten: 0 },
    /** Wird gerufen, sobald die wahre Größe bekannt ist */
    ongross: null,
    update(dt, s = {}) {
      schar.beginn(dt); const fliegt = s.mode === 'jet' || s.mode === 'glide' || (s.mode === 'air' && (s.agl || 0) > 1.2); luft = damp(luft, fliegt ? 1 : 0, 5, dt); const oben = luft > 0.35; let k = id; if (oben) k = art === 'flug' ? `${id}+flug` : art === 'fest' ? id : wunschArt({ k: { fluegel: 1 } }, id) || id; let f = schar.figur(k); if (!f) f = schar.figur(id); if (!f) { schar.ende(); return; }
      const G = f.G; if (!G0 && schar.F.get(id)?.G) { G0 = schar.F.get(id).G; const b = G0.nah; b.computeBoundingBox(); const q = b.boundingBox, g = G0.gross || 1; self.height = Math.max(0.25, Math.min(q.max.y, G0.hoehe) * g); self.leibmass = { halb: Math.max(0.05, Math.min(0.45 * (q.max.x - q.min.x), 0.3 * self.height) * g), vorn: Math.max(0, q.max.z * g * 0.8), hinten: Math.max(0, -q.min.z * g * 0.6) }; self.figure = { echt: true }; self.ongross?.(); }
      nick = damp(nick, oben ? Math.max(-0.7, Math.min(0.7, -(s.vertical || 0) * 0.07)) : -(s.slope || 0) * 0.8, 5, dt); roll = damp(roll, oben ? Math.max(-0.8, Math.min(0.8, -(s.turn || 0) * 0.5)) : 0, 4, dt); dazu = damp(dazu, oben && k !== id && art === 'flug' ? 0.3 * self.height : 0, 5, dt);
      const v = oben ? 0 : s.speed || 0, segelt = (s.vertical || 0) < -1.5 || ((s.speed || 0) > 12 && Math.abs(s.vertical || 0) < 1); schar.stelle(f, self, dt, { x: 0, y: dazu, z: 0, yaw: 0, nick, roll, steigt: segelt ? 0 : Math.max(0.6, (s.vertical || 0) / 4), s: 1, v, tut: oben && G.clips.has('fliegen') ? (segelt ? 'gleiten' : 'fliegen') : s.mode === 'swim' ? 'steh' : null, saat: 0.37, weit: 0 }); schar.ende(); self.thrust = 0;
    },
    setLook(n) { self.look = { ...self.look, ...n }; }, start() { schar.figur(id); return self.ready; },
    dispose() { self.disposed = true; schar.dispose(); root.parent?.remove(root); },
  }; schar.figur(id); return self;
}
