// Verdecktes nicht mitrechnen.
//
// Der Grafikchip im iPhone rechnet nur, was man am Ende sieht: Was hinter etwas Undurchsichtigem liegt, lässt er weg. Das geht aber nur bei Schattierern,
// die keinen Bildpunkt verwerfen können. Ein einziges discard im Quelltext genügt, auch eines, das nie an die Reihe kommt, und alles Verdeckte wird voll
// gerechnet (Apple, WWDC 2020, „Optimize Metal Performance for Apple silicon Macs“). TERRA braucht discard für gewöhnliche Stoffe nur hoch über dem Land,
// wo sich die Kacheln zur Erdkugel hin auflösen (atmosphere.js · uPatch). Darum hat jeder Stoff zwei Fassungen: unten gilt die ohne, oben die mit.
// Die zweite entsteht im Steigflug nebenher; umgestellt wird in kleinen Portionen, bevor sie gebraucht wird. ?schnitt=1 nimmt immer die mit discard.
//
// Andere Grafikchips lassen nur weg, was schon verdeckt ist, wenn es drankommt. Für sie zählt die Reihenfolge: von vorn nach hinten (vorneZuerst).

import { SCHNITT } from './atmosphere.js';
import { voraus } from './vorwaermen.js';

const FEST = new URLSearchParams(globalThis.location?.search || '').get('schnitt') === '1', BEREIT = 1200, ZURUECK = 800, NOT = 12000, JE_BILD = 5;
if (FEST) SCHNITT.an = true;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Hat dieser Stoff zwei Fassungen? */
export function doppelt(m) { if (!m?.isMaterial || !m.customProgramCacheKey) return false; const war = SCHNITT.an; SCHNITT.an = false; const a = m.customProgramCacheKey(); SCHNITT.an = true; const b = m.customProgramCacheKey(); SCHNITT.an = war; return a !== b; }

export class Schnitt {
  /** @param {import('./engine.js').Engine} engine */
  constructor(engine) { this.e = engine; this.stand = new WeakMap(); this.L = []; this.suche = 0; this.vor = 0; this.proben = []; }

  /** Je Bild. h: Höhe der Kamera in Metern */
  hoehe(h) {
    if (FEST || (!SCHNITT.an && h < BEREIT)) { if (this.L.length) this._stelle(JE_BILD); return; } const jetzt = performance.now();
    if (!SCHNITT.an) { if (!this.vor) { this.vor = 1; this._voraus().catch((err) => console.info('[terra] zweite Fassung:', err?.message || err)).then(() => { this.vor = 2; }); } if (this.vor < 2 && h < NOT) return; SCHNITT.an = true; this.suche = 0; }
    else if (h < ZURUECK) { SCHNITT.an = false; this.vor = 0; this.L = this._such(); this._stelle(JE_BILD); return; }
    if (jetzt > this.suche) { this.suche = jetzt + 1000; this.L = this._such(); } this._stelle(h > 4000 ? 1e9 : JE_BILD);
  }

  /** Stoffe in der Szene, die noch die andere Fassung haben */
  _such() { const L = new Set(); this.e.scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (!L.has(m) && (this.stand.get(m) || false) !== SCHNITT.an && doppelt(m)) L.add(m); }); return [...L]; }
  _stelle(n) { while (n-- > 0 && this.L.length) { const m = this.L.pop(); m.needsUpdate = true; this.stand.set(m, SCHNITT.an); } if (!this.L.length && this.proben.length) { for (const k of this.proben) k.dispose(); this.proben = []; } }

  /** Übersetzt die zweite Fassung nebenher an Abbildern: Der Stoff selbst zeichnet so lange mit der ersten weiter */
  async _voraus() {
    const P = new Map(); this.e.scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) for (const m of [].concat(o.material || [])) if (doppelt(m)) P.set(`${m.id}|${o.isInstancedMesh ? 1 : 0}${o.instanceColor ? 1 : 0}${o.isSkinnedMesh ? 1 : 0}${o.receiveShadow ? 1 : 0}`, [o, m]); });
    for (const [o, m] of P.values()) {
      if (this.e.contextLost || !o.parent) continue; const k = Object.create(m, { _listeners: { value: undefined, writable: true }, schnitt: { value: true } }), z = Object.create(o, { material: { value: k, writable: true }, children: { value: [] } }), P0 = this.e.renderer.info.programs, n = P0?.length; this.proben.push(k); await voraus(this.e, z); if (P0?.length !== n) await pause(40);          // Luft lassen, aber nur, wenn wirklich etwas übersetzt wurde
    }
  }
}

// ── Reihenfolge ──
const LOCH = new WeakMap(), weit = new WeakMap();
/** Blätter, Haare, Zäune: Stoffe mit Löchern kommen nach allem, was ganz dicht ist */
const loch = (m) => { let l = LOCH.get(m); if (l === undefined) LOCH.set(m, (l = m.alphaTest > 0 || m.loechrig ? 1 : 0)); return l; };
const radius = (o, g) => { let r = weit.get(o); if (r === undefined) { const s = o.boundingSphere || g?.boundingSphere; r = s && s.radius > 0 && Number.isFinite(s.radius) ? s.radius * o.matrixWorld.getMaxScaleOnAxis() : 0; weit.set(o, r); } return r; };
/** Vergleich für renderer.setOpaqueSort: zuerst, was mit seinem nächsten Punkt am nächsten ist. three.js ordnet sonst nach Stoffen */
export function vorneZuerst(a, b) {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder; if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  const l = loch(a.material) - loch(b.material); if (l) return l; const x = Math.max(0, a.z - radius(a.object, a.geometry)), y = Math.max(0, b.z - radius(b.object, b.geometry)); return x - y || a.z - b.z || a.id - b.id;
}
