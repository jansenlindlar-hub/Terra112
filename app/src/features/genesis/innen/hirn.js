// Der erste Raum: das Gehirn. Vier Haine aus Knoten, dazwischen die stärksten Verbindungen, die GENESIS gelernt hat.
//
// Durch die Haine läuft immer wieder derselbe Vorgang, langsam genug, um ihm zuzusehen: Ein echtes Werk der Welt wird
// angesehen, seine Erregung zieht von Schicht zu Schicht, und auf der Lichtung am Ende steht, was GENESIS erwartet – neben dem,
// was wirklich herauskam. Kein Wert ist erfunden. Man kann Knoten berühren, für einen Moment stumm schalten und einen Irrtum
// suchen helfen (denken.js); alles in einer Kopie.

import * as THREE from '../../../../vendor/three.min.js';
import { getLanguage, t } from '../../../ui/i18n.js';
import { BEREICHE, Kopf, werkeDerWelt } from './denken.js';
import { Fasern, Knoten, KUEHL, U, WARM, dingForm, dingStoff } from './licht.js';

const { abs, min, max, sin, cos, hypot, floor, PI } = Math, fuell = (k, ...a) => a.reduce((s, x, i) => s.replace(`{${i}}`, x), t(k)), glatt = (a, b, x) => { const q = min(1, max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); }, zahl = (x, n = 2) => { const s = abs(x) >= 10 ? x.toFixed(1) : x.toFixed(n); return document.documentElement.lang === 'en' ? s : s.replace('.', ','); }, gold = (i) => (i * 0.61803399) % 1;
/** Mitte der Lichtung, auf der die Vorhersage steht. Von hier gehen die Wege in die anderen Räume ab */
export const LICHTUNG = { x: 0, z: -116, r: 6.8 };
const EIN = [[0.36, 0.86, 0.84], 0.13], AUS = [[1, 0.74, 0.36], 0.3], ERST = [[0.34, 0.6, 1], 0.2], LETZT = [[0.76, 0.5, 1], 0.26], JUNG = [0.6, 1, 0.52], TAKT = 2.1, HALTEN = 7.5;
/** Farbe und Größe der Knoten einer Schicht. Wie viele Schichten es gibt, bestimmt das Netz: Es darf wachsen */
const hain = (l, n) => { if (!l) return EIN; if (l === n - 1) return AUS; const u = n > 3 ? (l - 1) / (n - 3) : 0; return [ERST[0].map((x, i) => x + (LETZT[0][i] - x) * u), ERST[1] + (LETZT[1] - ERST[1]) * u]; };
/** Von wo bis wo ein Hain reicht und wie weit sein Gewölbe ist: [Anfang, Ende, innerer und äußerer Halbmesser] */
const lage = (l, n) => { if (!l) return [-9, -40, 5.4, 15.5]; const h = n - 2, b = (-52 - -100) / h, z0 = -53 - (l - 1) * b, u = h > 1 ? (l - 1) / (h - 1) : 0; return [z0, z0 - b * (h > 2 ? 0.62 : 0.72) + 3 * u, 5.2 - 0.4 * u, 12.5 - 2.5 * u]; };
/** Farben der acht Bereiche, wie sie im Archiv auf den Buchrücken wiederkehren */
export const BEREICHFARBE = { form: [0.42, 0.9, 0.45], wesen: [1, 0.62, 0.3], koerper: [0.55, 0.75, 1], bauwerk: [0.95, 0.8, 0.52], mensch: [1, 0.55, 0.62], gebilde: [0.8, 0.55, 1], land: [0.4, 0.85, 0.75], klang: [0.65, 0.95, 1], boden: [0.75, 0.62, 0.45] };

export class Hirnhain {
  /** @param {object} o { innen: der Ort, welt: evo.world, gelernt: evo.hirn } */
  constructor({ innen, welt, gelernt }) {
    this.i = innen; this.welt = welt; this.gelernt = gelernt; this.werke = werkeDerWelt(welt); this.koepfe = new Map(); const viel = innen.stufe !== 'low'; this.mass = viel ? [1350, 850, 420] : [620, 420, 240]; this.netz = new THREE.Group(); this.F = new Fasern({ max: 4600, teile: viel ? 18 : 12, spiegel: viel }); this.K = new Knoten({ max: 1100, spiegel: viel }); this.B = new Fasern({ max: 90, teile: 2, spiegel: viel }); this.netz.add(this.F.netz, this.K.netz, this.B.netz);
    this.blende = 0; this.w = -9; this.halt = 0; this.gedanke = 0; this.werk = null; this.dinge = new Map(); this.offen = null; this.frage = null; this.gesucht = null; this.fertig = false; this.zeigt = []; this.stoff = dingStoff(); this.ding = null;
  }
  /** Aufbau in Portionen: jedes Mal ein Stück, bis alles steht */
  *aufbau() { yield* this._webe(this.bereich || 'wesen'); this.fertig = true; }
  kopf(id) { let k = this.koepfe.get(id); if (!k) { k = new Kopf(id, this.gelernt, this.welt.amp); k.werke = this.werke[id] || []; this.koepfe.set(id, k); } return k; }

  /** Wo ein Knoten steht. Der Weg in der Mitte bleibt frei; nach außen werden die Haine höher */
  ort(l, i, n) {
    if (l === this.k.S.length - 1) { const a = ((i + 0.5) / n - 0.5) * 3.75; return [LICHTUNG.x + sin(a) * LICHTUNG.r, i % 2 ? 3.15 : 2.15, LICHTUNG.z - cos(a) * LICHTUNG.r]; }
    // Ein Gewölbe über dem Weg: Die Knoten sitzen auf Bögen, dicht an den Seiten und hoch darüber
    const [z0, z1, r0, r1] = lage(l, this.k.S.length), a = (gold(i + 0.5) * 2 - 1) * 1.72, r = r0 + (r1 - r0) * gold(i * 7 + 3) ** 1.3, y = cos(a) * r * 0.82 + 0.9; return [sin(a) * r, max(0.95 + 0.9 * gold(i * 5), y), z0 + (z1 - z0) * ((i + 0.5) / n) + sin(i * 2.9) * 0.9];
  }

  /** Das Netz eines Bereichs in den Raum weben */
  *_webe(id) {
    const k = (this.k = this.kopf(id)); this.bereich = id; yield; const S = k.S, N = S.length, F = this.F.leer(), K = this.K.leer(), P = S.map((n, l) => Array.from({ length: n }, (_, i) => this.ort(l, i, n))); this.P = P; this.nr = []; this.verb = []; this.letzte = N - 2; this.ende = N - 1; yield;
    for (let l = 0; l < N; l++) { const [f, r] = hain(l, N); this.nr.push(P[l].map((p, i) => { const neu = l > 0 && l < N - 1 && k.jung(l, i); return K.dazu(...p, r * (0.8 + 0.5 * gold(i * 3)) * (neu ? 1.12 : 1), neu ? JUNG : f, { schicht: l, saat: gold(i) }); })); if (l < N - 1) P[l].forEach((p, i) => { const o = abs(p[0]) < 4.4 && p[1] > 3; F.dazu(p[0] + sin(i) * 0.6, o ? p[1] + 5 + 3 * gold(i) : 0, p[2] + cos(i * 1.3) * 0.6, p[0], p[1], p[2], { dick: 0.014 + 0.008 * gold(i), bogen: 0, seite: sin(i * 2.1) * 0.4, tief: cos(i * 1.9) * 0.4, vz: 2, ruhe: o ? 0.07 : 0.15, art: 1, saat: gold(i) }); }); }
    this.stiele = F.n; const soll = (l) => (l === 0 ? this.mass[0] : l === N - 2 ? this.mass[2] : Math.round(this.mass[1] / max(1, N - 3))); for (let l = 0; l < N - 1; l++) { const L = k.staerkste(l, soll(l)), top = abs(L[0].w); yield; for (const { i, j, w } of L) { const a = P[l][i], b = P[l + 1][j], quer = a[0] * b[0] < 0, g = (abs(w) / top) ** 0.8, h = quer ? max(0, 5 - (a[1] + b[1]) / 2) * 1.1 + 0.6 : 0.2 + gold(i * 5 + j) * 1.1, n = F.dazu(...a, ...b, { dick: 0.007 + 0.03 * g, bogen: h, seite: (gold(i + j * 3) - 0.5) * 1.6 + (quer ? 0 : Math.sign(a[0]) * 0.8), tief: 0, vz: w > 0 ? 1 : -1, schicht: l, ruhe: 0.018 + 0.1 * g, art: 0, saat: gold(i * 11 + j) }); if (n >= 0) this.verb.push([n, l, i, j, w]); } yield; }
    F.fertig(); K.fertig(); this.marken = new Set(); this.denke(this._naechstes());
  }
  _naechstes() { const L = this.k.werke; if (!L.length) return null; return L[this.gedanke++ % L.length]; }

  /** Ein Gedanke: dieses Werk ansehen. Die Erregung jeder Schicht wird zur Helligkeit der Fasern und Knoten */
  denke(w, mehr = {}) {
    this.werk = w; if (!w) return; const { k, F, K } = this, vor = mehr.vorher || null; this.e = Array.from(k.erwarte(w)); this.f = k.wirklich(w); this.vor = vor; this.fehler = k.fehler(w); const A = k.a, top = A.map((a, l) => { const s = Array.from(a, abs).sort((x, y) => y - x); return max(1e-4, s[floor(s.length * (l === this.ende ? 0 : 0.03))]); });
    A.forEach((a, l) => a.forEach((v, i) => K.erregt(this.nr[l][i], Math.sign(v) * min(1, abs(v) / top[l]) ** 0.85))); const C = A.map(() => 0); for (const [, l, i, , g] of this.verb) C[l] = max(C[l], abs(g * A[l][i])); for (const [n, l, i, , g] of this.verb) F.signal(n, min(1, (abs(g * A[l][i]) / (C[l] * 0.55 + 1e-6)) ** 0.75)); F.fertig(['iC']); K.fertig(['iE']); this.w = -0.55; this.halt = 0; this._tafeln(false); if (!mehr.bleibt) this._stelleDing(w); this.klang = 0;
  }

  /** Das Werk selbst, auf der Lichtung */
  _form(w) { const a = w.art; if (!a?.id) return null; const s = this.i.snap.arten.find((x) => x.id === a.id); if (!s) return null; let f = this.dinge.get(a.id); if (!f) { const m = s.mesh; f = { g: dingForm(m), h: s.height, r: s.radius }; if (this.dinge.size > 14) { const [k0, v0] = this.dinge.entries().next().value; if (!this.zeigt.some((z) => z.m.geometry === v0.g) && this.ding?.geometry !== v0.g) { v0.g.dispose(); this.dinge.delete(k0); } } this.dinge.set(a.id, f); } return f; }
  _stelleDing(w) { if (this.ding) { this.ding.removeFromParent(); this.ding = null; } const f = this._form(w); if (!f) return; const m = (this.ding = new THREE.Mesh(f.g, this.stoff)), s = min(2.7 / f.h, 2.1 / f.r); this.stoff.uniforms.uHoch.value = f.h; this.stoff.uniforms.uWuchs.value = 0; m.scale.setScalar(s); m.position.set(LICHTUNG.x, 0.75, LICHTUNG.z); m.frustumCulled = false; this.netz.add(m); }

  /** Namen, Balken und Werte im Halbrund. zeigen: die Welle ist angekommen */
  _tafeln(zeigen) {
    const S = this.i.schrift, { B, k } = this; B.leer(); S.wegMit('aus'); if (!zeigen || !this.werk) { B.fertig(); return; } const n = k.S[this.ende], P = this.P[this.ende]; for (let j = 0; j < n; j++) {
      const [x, y, z] = P[j], a = ((j + 0.5) / n - 0.5) * 3.75, qx = cos(a), qz = sin(a), nf = k.h.nf, e = this.e[j], f = j < nf ? this.f?.[j] : this.f ? 1 : null, balken = (v, d, vz, ruhe) => { const h = 0.12 + (min(2.6, max(-2.6, k.skala(j, v))) + 2.6) * 0.29; B.dazu(x + qx * d, 0.12, z + qz * d, x + qx * d, 0.12 + h, z + qz * d, { dick: 0.085, vz, ruhe, art: 2, saat: 0.5 }); return h; }; balken(e, -0.15, 1, 0.8); if (this.vor) balken(this.vor[j], -0.42, 1, 0.2); if (f !== null && f !== undefined) balken(f, 0.15, -1, 0.8);
      S.setz(`aus${j}`, t(`m_${k.namen[j]}`), { x, y: y + 0.74, z, gross: 0.31, farbe: [1, 0.86, 0.62], a: 0.95, zeit: U.uT.value + j * 0.05, frisch: true }); S.setz(`ausw${j}`, `${zahl(e)}${f !== null && f !== undefined ? `  ·  ${zahl(f)}` : ''}`, { x, y: y - 0.34, z, gross: 0.22, farbe: [0.75, 0.88, 1], a: 0.9, zeit: U.uT.value + 0.2 + j * 0.05, frisch: true, farben: (_, sp) => (sp < zahl(e).length ? WARM : [0.45, 0.7, 1]) });
    }
    B.fertig(); S.setz('ausname', this.werk.name, { x: LICHTUNG.x, y: 5.1, z: LICHTUNG.z, gross: 0.6, farbe: [1, 1, 1], a: 0.95, frisch: true }); S.setz('ausfehler', Number.isFinite(this.fehler) ? fuell('inDaneben', zahl(this.fehler)) : '', { x: LICHTUNG.x, y: 4.36, z: LICHTUNG.z, gross: 0.3, farbe: [0.7, 0.85, 1], a: 0.9, frisch: true });
    S.setz('ausleg', `${t('inErwartet')}   ${t('inWirklich')}`, { x: LICHTUNG.x, y: 0.5, z: LICHTUNG.z + 2.4, gross: 0.24, farbe: WARM, a: 0.8, frisch: true, farben: (_, sp) => (sp < t('inErwartet').length ? WARM : [0.45, 0.7, 1]) });
  }

  update(dt, P, sicht) {
    this.netz.visible = sicht > 0; if (!this.fertig) return; const w = this.F.w, kw = this.K.w; this.blende += ((this.wechsel ? 0 : 1) - this.blende) * (1 - Math.exp(-dt * 2.6)); w.uBlende.value = kw.uBlende.value = this.blende; this.B.w.uBlende.value = this.blende;
    if (this.wechsel) { if (this.blende < 0.04) { const z = this.wechsel; if (!z.g) z.g = this._webe(z.id); if (z.g.next().done) { this.wechsel = null; this._schilder(true); } } return; }
    const vorher = this.w; const E = this.ende; if (this.w < E + 0.35) this.w += dt / TAKT; else { this.w += dt * 0.12; this.halt += dt; } w.uWelle.value = kw.uWelle.value = this.w; const l0 = floor(vorher + 0.02), l1 = floor(this.w + 0.02); if (l1 !== l0 && l1 >= 0 && l1 <= E) this._ton(l1, P); if (vorher < E - 0.05 && this.w >= E - 0.05) this._tafeln(true);
    if (this.ding) { this.ding.rotation.y += dt * 0.22; const u = this.stoff.uniforms.uWuchs; u.value = min(1, u.value + dt * (this.w > 0 ? 0.24 : 0.1)); this.ding.position.y = 0.75 + 0.05 * sin(U.uT.value * 0.8); }
    if (this.halt > HALTEN && !this.offen && !this.frage && !this.sucht) { if (this.stummBis && U.uT.value > this.stummBis) this._sprichWieder(); this.denke(this._naechstes()); } if (this.stummBis && U.uT.value > this.stummBis && !this.offen && !this.sucht) { this._sprichWieder(); this.denke(this.werk, { bleibt: true }); }
    for (const z of this.zeigt) { z.a = min(1, z.a + dt * 1.6); z.m.rotation.y += dt * 0.5; z.s.uniforms.uWuchs.value = z.a; }
  }
  /** Jede Schicht hat ihren Akkord; wie viele Knoten feuern, bestimmt, wie voll er klingt */
  _ton(l, P) { const d = hypot(P.x, P.z - (l === this.ende ? LICHTUNG.z : (lage(l, this.ende + 1)[0] + lage(l, this.ende + 1)[1]) / 2)); if (d > 48) return; const v = 0.05 * (1 - d / 55), a = this.k.a[l]; let n = 0, m = 0; for (const x of a) m = max(m, abs(x)); for (const x of a) if (abs(x) > m * 0.45) n++; const T = [0, 7, 12, 16, 19, 24], z = min(T.length, 2 + floor((n / a.length) * 9)); this.i.glocke.akkord(98 * 2 ** ([0, 5, 7, 9, 10, 12][l === this.ende ? 5 : l] / 12), T.slice(0, z), v, 4.5); }

  /** Die acht Bereiche im Halbkreis um den Eingang, dazu die Namen der Haine */
  _schilder(an) { const S = this.i.schrift; S.wegMit('b_'); S.wegMit('h_'); if (!an) return; this.saat = BEREICHE.map((id, i) => { const a = ((i + 0.5) / BEREICHE.length - 0.5) * 4.4 + PI, x = sin(a) * 6.4, z = -cos(a) * 6.4 + 1.2; return { id, x, z, y: 1.5 }; }); this.saat.forEach((s) => S.setz(`b_${s.id}`, t(`inB_${s.id}`), { x: s.x, y: s.y + 0.78, z: s.z, gross: 0.23, farbe: s.id === this.bereich ? [1, 1, 1] : BEREICHFARBE[s.id], a: s.id === this.bereich ? 1 : 0.62 })); const N = this.ende + 1; for (let l = 0; l < N - 1; l++) if (l < 2 || l === N - 2) S.setz(`h_${l}`, t(l ? (l === 1 ? 'inHain1' : 'inHain2') : 'inHain0'), { x: 0, y: 5.3, z: lage(l, N)[0] + (l ? 2 : -0.5), gross: 0.62, farbe: hain(l, N)[0], a: 0.55 }); const w = this.k.wuchs; if (w) S.setz('h_w', fuell(/^(breit|tief|schlank)/.test(w.art) ? 'inGewachsen' : 'inGelernt', w.S.join(' · '), t(`inW_${w.art.replace(/\d/, '')}`)) + (w.besser > 0.005 ? fuell('inTreffer', zahl(w.besser * 100)) : ''), { x: 0, y: 4.55, z: lage(1, N)[0] + 2, gross: 0.26, farbe: JUNG, a: 0.7 }); S.setz('h_3', t('inHain3'), { x: 0, y: 6.7, z: LICHTUNG.z - 2, gross: 0.62, farbe: AUS[0], a: 0.55 }); }

  /** Was man hier berühren kann */
  nah(L, P, licht) {
    if (!this.fertig || this.wechsel) return; const T = U.uT.value; for (const s of this.saat || []) { const an = s.id === this.bereich, f = BEREICHFARBE[s.id]; licht.punkt(s.x, s.y + 0.06 * sin(T * 1.1 + s.x), s.z, an ? 1.5 : 0.8, f, an ? 0.95 : 0.5); licht.kristall(s.x, s.y + 0.06 * sin(T * 1.1 + s.x), s.z, an ? 0.5 : 0.34, T * 0.4 + s.z, f, an ? 1.3 : 0.7); if (!an && hypot(s.x - P.x, s.z - P.z) < 3) L.push({ x: s.x, y: s.y, z: s.z, r: 2.5, was: 'inBereich', tu: () => this.wechsle(s.id) }); }
    // Der nächste greifbare Knoten
    if (!this.offen) { let b = null, bd = 3.4; const py = P.y + 1.1; for (let l = this.sucht ? this.letzte : 0; l < this.ende; l++) for (let i = 0; i < this.P[l].length; i++) { if (this.sucht && !this.sucht.kreis.has(i)) continue; const p = this.P[l][i], d = hypot(p[0] - P.x, (p[1] - py) * 0.75, p[2] - P.z) * (l ? 1 : 1.35); if (d < bd) { bd = d; b = [l, i]; } } this._greif(b); if (b) { const p = this.P[b[0]][b[1]]; L.push({ x: p[0], y: p[1], z: p[2], r: 4.2, was: 'inKnoten', tu: () => (this.sucht ? this._probiere(b[1]) : this.oeffne(...b)) }); } }
    // Der Gedanke, der sich irrt, wartet am Rand der Lichtung
    if (this.irr === undefined) { this.irr = null; const x = this.k.irrtum(this.geloest || (this.geloest = new Set())); if (x) this.irr = x; } if (this.irr && !this.sucht && !this.offen) { const x = LICHTUNG.x + 5.6, z = LICHTUNG.z + 5.2, y = 1.5 + 0.1 * sin(T * 1.3); licht.kristall(x, y, z, 0.8, T * 0.7, [1, 0.72, 0.3], 1.3); licht.punkt(x, y, z, 2.6, [1, 0.62, 0.25], 0.45 + 0.2 * sin(T * 2.2)); if (hypot(x - P.x, z - P.z) < 3.6) L.push({ x, y, z, r: 3.2, was: 'inIrrtHin', tu: () => this._frage() }); }
  }
  _greif(b) { const a = this.griff; if (a && b && a[0] === b[0] && a[1] === b[1]) return; const setz = (q, m) => { const n = this.nr[q[0]][q[1]]; this.K.marke(n, m); }; if (a) setz(a, this.k.stumm.has(`${a[0]}:${a[1]}`) ? 2 : this.sucht?.kreis.has(a[1]) && a[0] === this.letzte ? 3 : 0); if (b && !(this.sucht && b[0] === this.letzte)) setz(b, 1); this.griff = b; this.K.fertig(['iE']); }

  /** Ein anderes Gehirn: Die Fasern lösen sich auf und weben sich neu */
  wechsle(id) { if (this.wechsel || id === this.bereich) return; this.schliesse(); this._sprichWieder(true); this.sucht = null; this.irr = undefined; this.geloest = null; this._tafeln(false); if (this.ding) { this.ding.removeFromParent(); this.ding = null; } this.i.glocke.akkord(130.8, [0, 5, 12, 17], 0.06, 4); this.i.sage(fuell('inWaehlt', t(`inB_${id}`))); this.gedanke = 0; this.wechsel = { id, g: null }; }

  /** Einen Knoten öffnen: Wer erregt ihn, wohin führt er, und darf er kurz schweigen? */
  oeffne(l, i) {
    const { k, F } = this, p = this.P[l][i], L = k.erregt(l, i, 3).filter((x) => x[0] > 0.02), jetzt = k.a[l][i]; this.offen = { l, i }; this._hebe(l, i, true); this._zeige(L.map((x) => x[1]), p); this.i.glocke.ton(262 * 2 ** ((i % 12) / 12), 0.08, 2.4, 0.4); const schweigt = k.stumm.has(`${l}:${i}`), text = `${L.length ? fuell('inErregt', L.map((x) => x[1].name).join(', ')) : t('inErregtNie')} ${jetzt < 0.05 ? t('inRuht') : fuell('inFeuert', zahl(jetzt))}${l && k.jung(l, i) ? ` ${fuell('inJung', Math.round(k.jung(l, i)).toLocaleString(getLanguage()))}` : ''}`; void F;
    this.i.spiel.karte(fuell('inKnotenN', i + 1, t(`inK${l === 0 ? 1 : l === this.letzte ? 3 : 2}`)), text, [...(l && !schweigt ? [[t('inStumm'), () => { this.schliesse(); this.schweig(l, i); }]] : []), [t('inWeiter'), () => this.schliesse()]]);
  }
  schliesse() { if (!this.offen) return; this._hebe(this.offen.l, this.offen.i, false); this._zeige([]); this.offen = null; this.i.spiel._redeZu(); }
  /** Die Fasern eines Knotens heller stellen */
  _hebe(l, i, an) { const D = this.F.g.attributes.iD.array; for (const [n, q, a, b, w] of this.verb) if ((q === l && a === i) || (q === l - 1 && b === i)) { if (an) this._ruhe ||= new Map(); if (an) { this._ruhe.set(n, D[n * 4 + 2]); D[n * 4 + 2] = 0.55 + 0.5 * min(1, abs(w)); } else if (this._ruhe?.has(n)) D[n * 4 + 2] = this._ruhe.get(n); } if (!an) this._ruhe = null; this.F.fertig(['iD']); }
  /** Bis zu drei Werke als kleine Gestalten neben einem Knoten */
  _zeige(W, p) { for (const z of this.zeigt) { z.m.removeFromParent(); z.s.dispose(); } this.zeigt = []; this.i.schrift.wegMit('z_'); W.forEach((w, j) => { const f = this._form(w); if (!f) return; const s = dingStoff({ saum: BEREICHFARBE[w.dom] }), m = new THREE.Mesh(f.g, s), g = min(0.95 / f.h, 0.62 / f.r), a = this.i.app.rig.bearing, q = (j - (W.length - 1) / 2) * 1.35; m.scale.setScalar(g); m.position.set(p[0] + cos(a) * q, max(0.9, p[1] - 0.2), p[2] + sin(a) * q); s.uniforms.uHoch.value = f.h; s.uniforms.uWuchs.value = 0; m.frustumCulled = false; this.netz.add(m); this.zeigt.push({ m, s, a: -0.2 * j }); this.i.schrift.setz(`z_${j}`, w.name, { x: m.position.x, y: m.position.y - 0.18, z: m.position.z, gross: 0.15, farbe: [0.9, 0.96, 1], a: 0.85 }); }); }

  /** Einen Knoten für einen Moment verstummen lassen: neue Rechnung in der Kopie, die alte Vorhersage bleibt blass daneben stehen */
  schweig(l, i, lang = 34) { const { k } = this, vor = this.e; k.stumm.clear(); k.stumm.add(`${l}:${i}`); this.K.marke(this.nr[l][i], 2); this.stummBis = U.uT.value + lang; this.denke(this.werk, { bleibt: true, vorher: vor }); this.i.glocke.ton(110, 0.09, 3, 0.1); this.i.sage(fuell('inStummText', i + 1), 7000); }
  _sprichWieder(still = false) { const { k } = this; if (!k?.stumm.size) return; for (const s of k.stumm) { const [l, i] = s.split(':').map(Number); if (this.nr[l]) this.K.marke(this.nr[l][i], 0); } k.stumm.clear(); this.stummBis = 0; this.K.fertig(['iE']); if (!still) this.i.sage(t('inStummWeg'), 3200); }

  // ──────────────────────────────────────────────────────────── Der Gedanke, der sich irrt ──

  _frage() { const x = this.irr; this.frage = x; this.denke(x.w); this.i.spiel.karte(t('inIrrt'), fuell('inIrrtText', x.w.name), [[t('inIrrtNimm'), () => { this.i.spiel._redeZu(); this.frage = null; this._suche(x); }], [t('inWeiter'), () => { this.i.spiel._redeZu(); this.frage = null; }]]); }
  /** Sechs Verdächtige: der richtige, die beiden nächstbesten und drei, die nur laut sind */
  _suche(x) { const laut = Array.from(this.k.a[this.letzte], (v, j) => [abs(v), j]).sort((a, b) => b[0] - a[0]).map((q) => q[1]), K = new Set([x.L[0][1], x.L[1][1], x.L[2][1]]); for (const j of laut) { if (K.size >= 6) break; K.add(j); } this.sucht = { x, kreis: K, n: 0 }; for (const j of K) this.K.marke(this.nr[this.letzte][j], 3); this.K.fertig(['iE']); this.i.glocke.akkord(147, [0, 3, 7, 10], 0.07, 4); }
  _probiere(j) {
    const { x } = this.sucht, f = x.L.find((q) => q[1] === j)[0], rang = x.L.findIndex((q) => q[1] === j); this.sucht.n++; this._griffWeg(); const [a, b] = [zahl(x.vorher), zahl(f)]; this.schweig(this.letzte, j, 14); if (rang === 0) { this._geloest(x, a, b); return; } this.i.sage(fuell(f < x.vorher - 0.004 ? 'inIrrtNah' : 'inIrrtNein', a, b), 7000); this.i.glocke.ton(f < x.vorher ? 196 : 104, 0.1, 2.5, 0.15); setTimeout(() => { if (this.sucht?.x === x) this.K.marke(this.nr[this.letzte][j], 3); }, 13000);
  }
  _griffWeg() { this.griff = null; }
  _geloest(x, a, b) { for (const q of this.sucht.kreis) this.K.marke(this.nr[this.letzte][q], q === x.j ? 2 : 0); this.sucht = null; (this.geloest ||= new Set()).add(x.w.name); this.irr = undefined; this.stummBis = U.uT.value + 26; this.i.sage(fuell('inIrrtJa', a, b), 7000); this.i.glocke.akkord(196, [0, 4, 7, 12, 16, 19], 0.1, 6); this.i.belohne(`irrtum_${this.bereich}`, t('inIrrtLohn'), fuell('inIrrtLohnText', x.w.name)); }

  dispose() { this.F.dispose(); this.K.dispose(); this.B.dispose(); this._zeige([]); for (const f of this.dinge.values()) f.g.dispose(); this.stoff.dispose(); this.netz.removeFromParent(); }
}
void KUEHL; void glatt;
