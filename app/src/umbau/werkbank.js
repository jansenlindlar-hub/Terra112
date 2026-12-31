// Die Werkbank: GENESIS arbeitet am Quelltext der App – im Wechsel eine Runde am eigenen, eine an dem der App.
//
// Eine Runde nimmt sich ein Ziel, macht Vorschläge (griffe.js), lässt jeden vom Türsteher prüfen (tor.js), webt daraus ein
// lauffähiges Programm (gang.js) und gibt es dem Schiedsrichter (pruefstand.js). Was gewinnt, wird Teil der neuen Fassung,
// und die nächste Änderung muss diese schlagen.
//
// Vorschläge kommen in Wellen: erst alle Regeln zusammen, dann jede einzeln, wo wirklich gerechnet wird (überall, je Modul, je Funktion),
// dann jede Stellgröße des eigenen Quelltexts kleiner und größer, danach zufällige Griffe, nach Arbeit gewichtet. Welche Griffe öfter glücken, merkt sie sich.
//
// Die Umgebung (Browser oder Labor) liefert: load(Pfad) → Text, make(Text, Pfad) → Adresse, get(Adresse) → Modul,
// drop(Adressen), root, clock() → ms, rast() → Pause, rnd(), sagt(Nachricht), stadt() → { io, jobs, takt }.

import { apply, clash, einsetzen, innerst, stuecke, zaehlwerk } from './baum.js';
import { stellgroessen, survey, sweeps, zufall } from './griffe.js';
import { hash, settle, weave } from './gang.js';
import { locked, opener, reject } from './tor.js';
import { SelbstPruefung, StadtPruefung } from './pruefstand.js';

export const ZIELE = { selbst: 'src/umbau/sucher.js', app: 'src/data/tile-builder.js' };
const O_PFADE = { lang: 'src/evolve/lang.js', studio: 'src/evolve/studio.js', judge: 'src/evolve/judge.js', ancestors: 'src/evolve/ancestors.js', math: 'src/core/math.js', library: 'src/evolve/library.js' };

export class Werkbank {
  constructor(env, stand = null) {
    this.env = env; this.s = { v: 1, fest: [], getan: [], lern: {}, versucht: 0, runden: { selbst: 0, app: 0 }, stufen: {}, log: [], ...(stand && typeof stand === 'object' ? stand : {}) }; if (!Array.isArray(this.s.fest)) this.s.fest = []; if (!Array.isArray(this.s.getan)) this.s.getan = [];
    this.getan = new Set(this.s.getan); this.text = new Map(); this.cache = new Map(); this.P = {}; this.ns = {}; this.heat = {}; this.wellen = {};
    this.load = async (u) => { let t = this.text.get(u); if (t === undefined) this.text.set(u, t = await env.load(u)); return t; };
  }

  /** Setzt eine Liste von Änderungen in die Quelltexte ein. Was nicht mehr passt oder nicht erlaubt ist, bleibt draußen. */
  async einbauen(liste) {
    const M = new Map(), raus = []; for (const c of liste) { let why = null, n = null; if (locked(c.path)) why = 'gehört nicht zum Erbgut'; else { const o = await this.load(c.path), t = M.get(c.path) ?? o; n = einsetzen(t, c.teile); why = n === null ? 'passt nicht mehr' : reject(c.path, o, n); } if (why) raus.push({ c, why }); else M.set(c.path, n); }
    return { M, raus };
  }
  async lade(entry, M) { const g = await weave({ entry, changed: M, load: this.load, cache: this.cache }); if (g.entry < 0) return this.env.get(new URL(entry, this.env.root).href); const u = settle(g.stoff, this.env.make, this.env.root); try { return await this.env.get(u[g.entry]); } finally { this.env.drop?.(u); } }
  /** Alle Module, aus denen ein Ziel besteht */
  async teile(entry) { const S = new Set(), open = [entry]; while (open.length) { const u = open.pop(); if (S.has(u)) continue; S.add(u); const t = await this.load(u); await weave({ entry: u, changed: new Map(), load: this.load, cache: this.cache }); void t; for (const x of this.cache.get(u).l.fest) if (x.to) open.push(x.to); } return [...S]; }

  async bereit(ziel) {
    if (this.P[ziel]) return; const e = this.env, entry = ZIELE[ziel], O = await e.get(new URL(entry, e.root).href);
    if (ziel === 'app') this.P.app = new StadtPruefung({ ...(await e.stadt()), clock: e.clock, rast: e.rast });
    else { const Q = {}; for (const k in O_PFADE) Q[k] = await e.get(new URL(O_PFADE[k], e.root).href); this.P.selbst = new SelbstPruefung({ O: Q, clock: e.clock, rast: e.rast, rnd: e.rnd }); }
    await this.P[ziel].start(O); this.mods ||= {}; this.mods[ziel] = (await this.teile(entry)).filter((u) => !locked(u)); this.M = (await this.einbauen(this.s.fest)).M;
    this.ns[ziel] = this.mods[ziel].some((u) => this.M.has(u)) ? await this.lade(entry, this.M) : O; await this.hitze(ziel);
  }

  /** Wo wird gerechnet? Ein Lauf mit Zählern in jeder Funktion und Schleife. */
  async hitze(ziel) {
    const M = new Map(this.M), B = {}, z = []; let ab = 0; for (const u of this.mods[ziel]) { const q = zaehlwerk(M.get(u) ?? (await this.load(u)), ab); B[u] = { ab, B: q.B }; ab += q.B.length; M.set(u, q.text); }
    z.length = ab; z.fill(0); globalThis.__h = (k) => { z[k]++; }; const ns = await this.lade(ZIELE[ziel], M); z.fill(0); await this._probe(ziel, ns); let sum = 0; const H = {};
    for (const u in B) { const at = innerst(B[u].B); for (const b of B[u].B) { b.z = z[B[u].ab + b.i]; b.w = b.z * b.n; sum += b.w; } H[u] = { at, zahl: B[u].B.reduce((s, b) => s + b.z, 0) }; }
    for (const u in H) { const at = H[u].at; H[u].h = (n) => { const b = at(n); return b ? b.w / sum : 0; }; H[u].lief = (n) => at(n)?.z > 0; H[u].sum = B[u].B.reduce((s, b) => s + b.w, 0) / sum; } this.heat[ziel] = H; this.wellen[ziel] = null; globalThis.__h = () => {};
  }
  /** Der kürzeste Lauf, der alles einmal berührt */
  async _probe(ziel, ns) { const P = this.P[ziel]; if (ziel === 'app') return P.gleich(ns); P.messung(ns); for (let i = 0; i < 2; i++) await P.fest(ns, P.feste[i], 40); return null; }

  /** Läuft die Fassung davon? Erst mit Zählern: höchstens viermal so viel Arbeit wie bisher. N: Map(Pfad → neuer Text) */
  async zahm(ziel, N) {
    const M = new Map(this.M); let max = 5000, n = 0; for (const [u, t] of N) { M.set(u, zaehlwerk(t).text); max += this.heat[ziel][u].zahl * 4; } globalThis.__h = () => { if (++n > max) throw new RangeError('läuft davon'); };
    try { const ns = await this.lade(ZIELE[ziel], M); n = 0; return ziel === 'app' ? await this.P.app.gleich(ns) : await this._probe(ziel, ns); } catch (e) { return String(e?.message || e).slice(0, 80); } finally { globalThis.__h = () => {}; }
  }

  /** Vorschläge: { teile: [{ path, edits }], wo, was, heiss } */
  async *vorschlaege(ziel) {
    const H = this.heat[ziel], S = {}, sum = (L) => L.reduce((s, x) => s + x.heiss, 0); for (const u of this.mods[ziel]) if (H[u]?.sum > 1e-4) { const t = this.M.get(u) ?? (await this.load(u)); S[u] = survey(t, opener(t)); }
    const W = []; for (const u in S) for (const g of sweeps(S[u], H[u].h)) W.push({ path: u, ...g });
    const bund = (L, wo) => { const T = new Map(); for (const g of L) T.set(g.path, [...(T.get(g.path) || []), ...g.edits]); const n = L.reduce((s, g) => s + g.edits.length, 0); return { teile: [...T].map(([path, edits]) => ({ path, edits })), wo, was: `Regel ${L[0].regel}${n > 1 ? ` an ${n} Stellen` : ''}`, regel: L[0].regel, heiss: sum(L) }; };
    const R = new Map(); for (const g of W) if (g.heiss > 1e-4) R.set(g.regel, [...(R.get(g.regel) || []), g]); const lohnt = (u) => u?.ok || u?.gewinn > 0.01, L1 = [...R.values()].map((L) => bund(L, `${new Set(L.map((g) => g.path)).size} Module`)).filter((k) => k.heiss > 3e-3).sort((a, b) => b.heiss - a.heiss);
    // Ganz zu Beginn alle Regeln auf einmal: Jede für sich bringt oft zu wenig, um es sicher zu messen
    if (R.size > 1) { const T = new Map(); let n = 0; for (const g of W) if (g.heiss > 1e-4) { const L = T.get(g.path) || []; for (const e of g.edits) if (!clash(L, [e])) { L.push(e); n++; } T.set(g.path, L); } if (n) yield { teile: [...T].map(([path, edits]) => ({ path, edits })), wo: `${T.size} Module`, was: `alle Regeln an ${n} Stellen`, regel: 'alle', heiss: sum(W), welle: 1 }; }
    // Dann jede Regel überall. Nur wo sie etwas zu bringen scheint, wird je Modul und je Funktion weitergesucht
    for (const k of L1) {
      if (!lohnt(yield { ...k, welle: 1 })) continue; const L = R.get(k.regel), P = [...new Set(L.map((g) => g.path))].map((p) => bund(L.filter((g) => g.path === p), 'ganzes Modul')).sort((a, b) => b.heiss - a.heiss);
      for (const m of P) if (m.heiss > 3e-3 && (P.length === 1 || lohnt(yield { ...m, welle: 1 }))) for (const g of L) if (g.path === m.teile[0].path && g.heiss > 8e-3) yield { ...bund([g], g.wo), welle: 1 };
    }
    // Dann die Stellgrößen des eigenen Quelltexts: Wie fein muss gemessen, wie viel gesammelt werden? Im Wechsel über die Module
    if (ziel === 'selbst') { const G = []; for (const u of this.mods[ziel]) if (H[u]?.zahl > 0) { const t = this.M.get(u) ?? (await this.load(u)); G.push(stellgroessen(S[u] || survey(t, opener(t)), H[u].h, H[u].lief).map((g) => ({ path: u, ...g }))); } for (let i = 0; G.some((g) => i < g.length); i++) for (const g of G) if (g[i]) yield { teile: [{ path: g[i].path, edits: g[i].edits }], wo: g[i].wo, was: g[i].was, griff: 'zahl', heiss: g[i].heiss, welle: 1.5 }; }
    const L = Object.keys(S); if (!L.length) return; for (;;) { const u = L.map((x) => [Math.sqrt(H[x].sum) * this.env.rnd(), x]).sort((a, b) => b[0] - a[0])[0][1], g = zufall(this.env.rnd, S[u], H[u].h, this.s.lern); yield g ? { teile: [{ path: u, edits: g.edits }], wo: g.wo, was: g.was, griff: g.griff, heiss: g.heiss, welle: 2 } : null; }
  }

  /** Eine Runde an einem Ziel. @param {number} ms so lange (Rechenzeit), @returns {Promise<Array>} was gewonnen hat */
  async runde(ziel, ms, stop = () => false) {
    await this.bereit(ziel); const t0 = this.env.clock(), P = this.P[ziel], neu = []; this.s.runden[ziel]++; this.wellen[ziel] ||= this.vorschlaege(ziel); let leer = 0;
    while (this.env.clock() - t0 < ms && !stop() && leer < 60) {
      const { value: k, done } = await this.wellen[ziel].next(this.urteil); this.urteil = null; if (done) break; if (!k) { leer++; continue; } const N = new Map(), alt = new Map(); for (const { path, edits } of k.teile) { const t = this.M.get(path) ?? (await this.load(path)); alt.set(path, t); N.set(path, apply(t, edits)); }
      const id = hash([...N].map((x) => x.join('\n')).join('\n')); if (this.getan.has(id)) { leer++; continue; } leer = 0; const L = k.griff && (this.s.lern[k.griff] ||= [0, 0]), aus = (stufe) => { this.s.stufen[stufe] = (this.s.stufen[stufe] || 0) + 1; }; if (L) L[0]++; this.merke(id); this.s.versucht++;
      let nein = null; for (const [u, t] of N) nein ||= reject(u, await this.load(u), t); if (nein) { aus('verboten'); continue; } this.env.sagt({ t: 'versuch', id, ziel, path: k.teile[0].path, wo: k.wo, was: k.was });
      const weg = await this.zahm(ziel, N); if (weg) { aus(/läuft davon/.test(weg) ? 'läuft davon' : 'anders oder kaputt'); if (!L) this.env.sagt({ t: 'urteil', id, ok: false, grund: weg, heiss: k.heiss }); continue; } if (L) L[1] += 0.1;
      const M = new Map([...this.M, ...N]); let r; const bisher = new Map([...this.M, ...alt]), laden = async () => [await this.lade(ZIELE[ziel], bisher), await this.lade(ZIELE[ziel], M)]; try { r = await P.pruefe(laden, { ...(k.welle === 1 ? {} : { stufen: [12, 24, 48] }), tempo: k.welle === 1.5 }); } catch (e) { r = { ok: false, grund: String(e?.message || e).slice(0, 80) }; }
      // Teilen sich beide Ziele das Modul, muss auch das andere noch dasselbe tun
      if (r.ok) for (const z in ZIELE) if (z !== ziel && this.P[z] && [...N.keys()].some((u) => this.mods[z].includes(u))) { const d = await this.P[z].gleich(await this.lade(ZIELE[z], M)).catch(() => 'kaputt'); if (d) r = { ok: false, grund: `stört ${z}` }; }
      this.urteil = r; aus(r.ok ? 'gewonnen' : r.grund.replace(/ \(.*/, '')); this.env.sagt({ t: 'urteil', id, ok: r.ok, grund: r.grund, gewinn: r.gewinn, tt: r.t, n: r.n, heiss: k.heiss }); if (!r.ok) continue; if (L) L[1]++;
      // Ein Bündel über mehrere Module wird je Modul abgelegt; der Beleg gilt für alle zusammen
      for (const { path, edits } of k.teile) { const t = alt.get(path), [a, b] = edits[0], c = { id, ziel, path, wo: k.wo, was: k.was, stellen: edits.length, bund: k.teile.length, art: r.art, grund: r.grund, gewinn: Number(r.gewinn.toFixed(4)), t: Number(r.t.toFixed(1)), n: r.n, zeit: Date.now(), alt: t.slice(a, b).slice(0, 400), neu: String(edits[0][2]).slice(0, 400), teile: stuecke(t, edits) }; this.s.fest.push(c); neu.push(c); this.env.sagt({ t: 'fund', c }); }
      this.M = M; this.ns[ziel] = r.ns; for (const z in this.ns) if (z !== ziel && [...N.keys()].some((u) => this.mods[z].includes(u))) this.ns[z] = await this.lade(ZIELE[z], M); await this.hitze(ziel); this.wellen[ziel] = this.vorschlaege(ziel);
    }
    return neu;
  }
  merke(id) { this.getan.add(id); this.s.getan = [...this.getan].slice(-4000); }

  /** Alles zusammen gegen das Original, beide frisch geladen: der ehrliche Gesamtwert. null, wenn es nichts zu vergleichen gibt */
  async bilanz(ziel, n = 20) {
    await this.bereit(ziel); const U = this.mods[ziel].filter((u) => this.M.has(u)); if (!U.length) return null; const O = new Map(); for (const u of U) O.set(u, await this.load(u));
    return this.P[ziel].vergleich(await this.lade(ZIELE[ziel], O), await this.lade(ZIELE[ziel], this.M), n);
  }
}
