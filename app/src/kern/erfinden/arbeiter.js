// Der Rechenfaden des Erfinders. Er hat die Bibliothek, die Kerne und die Erfahrung und sonst nichts: keinen Spielstand, kein Netz, keinen Zugriff auf den Prüfer außer über Fragen.
import { nimmAuf } from './aufnahme.js';
import { Werkbank, nachgeprueft } from './werkbank.js';
import { ZWECKE, koennen, pruefe } from './pruefer.js';
import { traegerVon } from './traeger.js';
import { zufall } from './rechnen.js';
let W = null, D = null, eigene = new Map(), namen = new Set(); const C = new Map();
const hol = (k) => { const e = eigene.get(k); if (e) return e.L; let L = C.get(k); if (!L) { L = nimmAuf(k)?.L || []; C.set(k, L); if (C.size > 240) C.delete(C.keys().next().value); } return L; };
const schl = (Z) => Z.map((z) => z[0]).sort().join('+');
/** Was noch niemand kann: Zwecke, die in keinem Ding der Bibliothek zusammenkommen, die sie einzeln aber beherrscht. Neugier heißt hier: dort suchen, wo eine Lücke ist */
function luecke(r) { const alle = Object.keys(ZWECKE), da = new Set(D.paare || []); for (const e of eigene.values()) da.add(schl(e.Z)); for (let i = 0; i < 60; i++) { const n = r() < 0.45 ? 2 : r() < 0.75 ? 3 : 4, S = new Set(); while (S.size < n) { const z = alle[Math.floor(r() * alle.length)]; if (z === 'tragen' && r() < 0.6) continue; S.add(z); } if (S.has('liegen') && (S.has('sitzen') || S.has('lehnen'))) continue; const Z = [...S].map((z) => (ZWECKE[z].zahl ? [z, { ablegen: [2, 3, 4], leuchten: [1, 1.6], fassen: [5, 20], steigen: [0.8, 1.5], aufhaengen: [2, 4] }[z][Math.floor(r() * (z === 'ablegen' ? 3 : 2))]] : [z])); if (!da.has(schl(Z))) return Z; } return [['sitzen'], ['leuchten', 1.6]]; }
const TU = {
  bereit(m) { D = m.daten; namen = new Set(m.namen || []); eigene = new Map((m.eigene || []).map((e) => [e.id, e])); W = new Werkbank({ traeger: D.traeger.map(([k, s, z, w, kern, n]) => ({ k, s, z, w, kern, n })), hol, erfahrung: m.erfahrung || structuredClone(D.erfahrung), saat: m.saat || 1, vergeben: (n) => namen.has(n.toLowerCase()) }); for (const e of eigene.values()) W.behalte(e, e.id); return { kerne: D.traeger.length, eigene: eigene.size }; },
  erfinde(m) { W.X.r = zufall(m.saat || 1 + Math.floor(Math.random() * 1e9)); const Z = m.Z?.length ? m.Z : luecke(W.X.r), r = W.erfinde(Z, { budget: m.budget || 240, beiVersuch: (v, P) => { if (v % 6 === 0) globalThis.postMessage({ nr: m.nr, zwischen: { versuche: v, grund: P.gut ? 'Bestanden' : P.grund } }); } }); const o = { gut: r.gut, Z, name: r.name, g: r.g, L: r.L, her: r.her, versuche: r.versuche, mass: r.mass, kg: r.kg, grund: r.grund }; if (r.gut && m.id) { const e = { id: m.id, ...o }; eigene.set(m.id, e); namen.add(r.name.toLowerCase()); W.behalte(e, m.id); } return o; },
  erfahrung() { return W.X.E; },
  /** Eingelesenes wird hier noch einmal unabhängig geprüft, bevor es gilt */
  pruefe(m) { const r = pruefe(m.L, m.Z); return r.gut ? nachgeprueft(m.L, m.Z) : r; },
  koennen(m) { return koennen(m.L || hol(m.k)); },
  /** Ein Ding vor aller Augen auseinandernehmen: Für jeden Zweck die Teile, ohne die er verloren wäre */
  zerlege(m) { return { L: hol(m.k), T: traegerVon(m.k, { hoechstens: 140 }) }; },
};
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) { globalThis.onmessage = ({ data: m }) => { let aus, fehler = null; try { aus = TU[m.tu](m); } catch (e) { fehler = String(e?.stack || e); } globalThis.postMessage({ nr: m.nr, aus, fehler }); }; globalThis.postMessage({ da: 1 }); }
export { TU };
