// Hier forscht GENESIS allein, in einem eigenen Faden. Kein Netz, kein Speicher, kein zweiter Faden: Der Stand geht als Text an die Seite, und nur die Seite sichert ihn.
// Der Prüfer sitzt im selben Faden, aber hinter einer Tür: Die Forscherin bekommt weder seine Aufgaben noch seine Ergebnisse zu sehen.
import { Nacht } from '../../../../kern/selbst/nacht.js';
import { Werkbank } from '../../../../kern/selbst/werkbank.js';
import { formenDerNacht } from '../../../../kern/selbst/tafel.js';
import { oeffne, packe } from '../../../../kern/selbst/gepaeck.js';
import { Pruefer } from '../../../../kern/selbst/pruefer.js';
import { wuerfel } from '../../../../kern/selbst/welt.js';
for (const n of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'WebTransport', 'BroadcastChannel', 'Worker', 'SharedWorker']) try { Object.defineProperty(self, n, { value: undefined, configurable: false }); } catch { /* gibt es hier nicht */ }
/** So viel Arbeit an echten TERRA-Aufgaben gehört zu jeder Runde (Simulationen) */
const WERK = 90; let n = null, b = null, P = null, kontrolle = 0;
const lage = () => ({ nr: n.nr, art: n.art, saat: n.saat, E: n.E, erfolg: n.erfolg, gebiete: n.felder.length, teile: n.W.teile.filter((t) => !t.ruht).length, ruhend: n.W.teile.filter((t) => t.ruht).length, regeln: n.W.regeln.size, byte: n.W.byte, offen: n.offen.length, begegnet: n.begegnet, eingetroffen: n.eingetroffen.length, vorhergesagt: n.W.teile.filter((t) => t.von !== 'beobachtet').length, wandel: n.wandel?.length || 0, irrwege: n.irrwege?.length || 0, zurueck: n.zurueck, punkte: n.punkte.map((p) => ({ nr: p.nr, erfolg: p.erfolg })) });
const tun = {
  start({ stand, saat, art, pruefung }) { let genau = true, fehlt = []; if (stand) { const o = oeffne(stand); ({ genau, fehlt } = o); n = o.nacht; b = o.bank; } else { n = new Nacht({ saat, art, budget: { terra: true } }); b = new Werkbank(null, saat); } kontrolle = pruefung; P = new Pruefer(n.saat, kontrolle, { je: 2, terra: !!n.budget.terra }); return { ...lage(), genau, fehlt }; },
  /** So viele Runden, wie in die Zeit passen, aber nie über das Ziel oder den nächsten Messpunkt hinaus */
  tick({ ms = 300, bis = Infinity }) { const t0 = performance.now(), L = []; do { if (n.nr >= bis) break; const e = n.runde(), w = b.schritt(n.W, n.v, WERK); if (w.length) e.neu = [...e.neu, ...w]; L.push(e); } while (performance.now() - t0 < ms); return { L, ms: performance.now() - t0, lage: lage() }; },
  miss({ frisch }) { const t0 = performance.now(), m = P.bogen(n, wuerfel(frisch)); return { ...m, ms: Math.round(performance.now() - t0) }; },
  stand: () => JSON.stringify({ nacht: n, bank: b }), lage,
  /** Das Gepäck: alles Gelernte, unabhängig von dieser App-Fassung */
  gepaeck: () => packe(n, b),
  /** Für die gemeinsame Tafel: nur Bestätigtes, dazu die Formen, nach denen andere Lerner zuerst suchen sollen */
  tafel: () => ({ ...b.tafel(), formen: n.nr >= 25 ? formenDerNacht(n.W, n.v) : {}, runde: n.nr }),
  zurueck({ nr }) { return n.zurueckZu(nr) ? lage() : null; },
  /** Was sie weiß, für die Ansicht */
  wissen() { const W = n.W, z = (e) => ({ n: e.n, f: Object.keys(e.f).length, gut: e.gut || 0, seit: e.seit || 0, tat: e.tat || '' }); return { nr: n.nr, teile: W.teile.map((t) => ({ w: t.w, n: t.z.n, f: Object.keys(t.z.f).length, gut: t.gut || 0, seit: t.seit, von: t.von, tat: t.tat || '', ruht: t.ruht || 0, begegnet: t.begegnet || 0 })), regeln: [...W.regeln].map(([w, e]) => ({ w, ...z(e) })), zeigt: [...W.zeigt].map(([w, e]) => ({ w, ...z(e) })), eingetroffen: n.eingetroffen, stimmen: [...n.stimmen].map(([w, s]) => ({ w, belege: s.von.length, T: s.T, O: s.O, seit: s.seit, tat: s.tat })).sort((a, b) => b.belege - a.belege || a.w.length - b.w.length).slice(0, 60), verblasst: n.verblasst || [], irrwege: n.irrwege || [], wandel: n.wandel || [], werte: Object.fromEntries(Object.entries(n.werte).map(([k, x]) => [k, { n: x.n, w: x.w }])), buch: n.buch, offen: n.offen.length, v: n.v, bank: { buch: b.buch, irrwege: b.irrwege, quellen: b.quellen, staende: Object.fromEntries(Object.entries(b.staende).map(([k, s]) => [k, { n: s.n, fassung: s.fassung, beleg: s.beleg, von: s.tafel?.von || null, wo: s.tafel?.wo || null, w: s.tafel?.w || null, gescheitert: s.gescheitert }])), schloesser: b.schloesser } }; },
};
onmessage = ({ data: d }) => { try { postMessage({ id: d.id, aus: tun[d.tu](d) ?? null }); } catch (e) { postMessage({ id: d.id, fehler: String(e?.message || e) }); } };
postMessage({ bereit: true });
