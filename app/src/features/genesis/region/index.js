// Die Region: hält Plan, Spuren im Boden, Bauten, Bewohner und alles, was sich in einer Gegend verändert, zusammen.
//
// Beim Betreten entsteht der Plan neu und immer gleich (plan.js). Die Spurenkarte steht, bevor die erste Kachel Boden gebaut wird; die Bauten kommen
// als Entwürfe in die Bauhütte und bekommen dort dieselben Fernstufen wie alles andere. Gespeichert wird nur, was abweicht: Stücke, die der Spieler
// abgerissen oder verändert hat, und die Lage der Gegend (lage.js) als Tatsachen.
//
// Was man sieht, folgt aus der Lage: Bach, Brunnenspiegel, Mühlrad, Äcker, Riff und die Arbeit der Leute werden in jedem Bild daraus gerechnet, nie
// durch ein Ereignis umgeschaltet. Darum stimmt die Welt auch nach dem Laden, nach einem Tag Abwesenheit und nach jeder Reihenfolge von Taten.

import { atmo } from '../../../render/atmosphere.js';
import { getLanguage, t } from '../../../ui/i18n.js';
import { spurU, Spuren } from '../spuren.js';
import { Bachbett } from './bett.js';
import { hinab, hinauf } from './hoehle.js';
import { hoehlenplan } from './hoehlenplan.js';
import { REGION } from './kueste.js';
import { ahnt, folge, neueLage, pruefeLage, weiter } from './lage.js';
import { Leute } from './leute.js';
import { GEN, plane } from './plan.js';
import { male, stuecke, talwaerts } from './stuecke.js';
import { Turmsignal } from './turmsignal.js';
import { Zwei } from './zwei.js';
import { REDE } from './worte.js';

const REGIONEN = { w0: REGION }, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2, STUNDE = 45, GEHT = 3.4, weit = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), l = () => (getLanguage() === 'de' ? 'de' : 'en');

export class Region {
  constructor(S) { this.S = S; this.p = null; this.i = null; this.weltId = null; this.B = new Map(); this.Q = new Map(); this.W = {}; this.fertig = new Map(); this.t = 0; this.pruefT = 0; this.leute = new Leute(this); this.signal = new Turmsignal(this); this.zwei = new Zwei(this); this.halte = false; }
  get sound() { return this.S.sound; }
  get uhr() { return this.place?.uhr ?? 12; }
  zustand() { const W = {}; for (const [i, q] of Object.entries(this.W)) W[i] = { v: q.v, weg: q.weg.slice(0, 200), Z: q.Z, wall: q.wall }; return { v: 1, W, zwei: this.zwei.zustand() }; }
  lies(j) { this.W = {}; this.zwei.lies(j?.zwei); if (!j || typeof j !== 'object') return; for (const [i, q] of Object.entries(j.W || {})) if (REGIONEN[i] && q && typeof q === 'object') this.W[i] = { v: Number(q.v) || GEN, weg: (Array.isArray(q.weg) ? q.weg : []).filter((x) => typeof x === 'string' && x.length < 40).slice(0, 200), Z: pruefeLage(q.Z), wall: klemm(Number(q.wall) || 0, 0, 1e15) }; }
  get hier() { return this.weltId ? (this.W[this.weltId] ||= { v: GEN, weg: [], Z: neueLage(), wall: 0 }) : null; }
  get lage() { return (this.hier || { Z: neueLage() }).Z; }
  folge() { return folge(this.lage); }
  pName(id) { return this.p?.O[id]?.name || null; }

  /** Vor dem ersten Bild einer Welt: Plan und Spurenkarte. place darf noch keine Bauplätze haben, sonst sähe der Plan ein anderes Land */
  bereite(W, place) {
    this.halte = false; this.raus(); const R = REGIONEN[W?.i]; if (!R || !place) return false; this.i = this.weltId = W.i; this.place = place; this.h = place.h; this.sea = place.snap.land.sea || 0; const roh = (x, z) => place.h(x, z); let q = this.fertig.get(W.i); if (!q) { const p = plane({ ...R, h: roh, meer: this.sea }); if (R.boje) p.boje = R.boje; q = { p, L: stuecke(p, roh, this.sea), hplan: hoehlenplan(p, roh), bett: p.bach ? new Bachbett(p.bach, roh, { meer: this.sea }) : null }; this._feste(q, roh); this._ansWasser(q); this.fertig.set(W.i, q); } this.p = q.p; this.L = q.L; this.hplan = q.hplan; Object.assign(this, q.fest); this.bett = q.bett; if (q.bett) place.baeche = [q.bett];
    this.spuren = male(new Spuren({ x0: R.x0, z0: R.z0, x1: R.x1, z1: R.z1 }), this.p, this.bett).setze(); if (this.p.O.meer && place.meer) place.meer.frei = [{ x: this.p.O.meer.x, z: this.p.O.meer.z, r: 27 }];
    const H = this.hier; if (H.wall) this._zeit(Math.min(72, Math.max(0, (Date.now() - H.wall) / 1000 / 420)), true); this._anwenden(true); return true;
  }
  /** Was am Bach steht, richtet sich nach seinem Spiegel: Das Mühlrad taucht gerade ein. Am Anfang des Bachs, gleich neben dem Brunnen, steht der Trog, in den er überläuft */
  _ansWasser(q) {
    const { bett } = q, M = q.p.O.muehle, m = q.L.find((s) => s.id === 'muehle'); if (!bett) return; if (M && m) { let b = null; for (const s of bett.L) { const d = Math.hypot(s.x - M.x - Math.cos(M.dreh) * 1.72, s.z - M.z + Math.sin(M.dreh) * 1.72); if (!b || d < b.d) b = { d, w: s.w }; } m.y = b.w + 0.07; }
    const a = bett.L[bett.von], e = bett.L[Math.min(bett.L.length - 1, bett.von + 2)], D = q.p.O.dorf; if (a && D) { const w = Math.atan2(e.x - a.x, e.z - a.z); q.fest.trog = { x: a.x - Math.sin(w) * 1.5, z: a.z - Math.cos(w) * 1.5, dreh: w }; }
  }
  /** Stellen, die nicht im Plan stehen, aber aus ihm folgen */
  _feste(q, h) {
    const { O, bach, netz, ausfluss } = q.p, F = (q.fest = {}); if (bach) { const i = Math.floor(bach.length * 0.86), p = bach[i], v = bach[i - 3], a = Math.atan2(p[0] - v[0], p[1] - v[1]); F.rast = { x: p[0] + Math.cos(a) * 11, z: p[1] - Math.sin(a) * 11 }; let n = 0; while (h(F.rast.x, F.rast.z) < this.sea + 0.9 && n++ < 20) { F.rast.x -= Math.sin(a) * 1.5; F.rast.z -= Math.cos(a) * 1.5; } F.rast.dreh = talwaerts(h, F.rast.x, F.rast.z);
      F.stege = []; for (const s of netz.S) for (let k = 1; k < s.P.length; k++) { const P = s.P[k], b = bach.findIndex((o) => Math.hypot(o[0] - P[0], o[1] - P[1]) < 1.4); if (b < 2 || P[3] || F.stege.some((o) => Math.hypot(o.x - P[0], o.z - P[1]) < 9) || (O.dorf && Math.hypot(P[0] - O.dorf.x, P[1] - O.dorf.z) < 9)) continue; const u = s.P[Math.max(0, k - 2)], w = s.P[Math.min(s.P.length - 1, k + 2)]; F.stege.push({ x: P[0], z: P[1], y: P[2], a: Math.atan2(w[0] - u[0], w[1] - u[1]) }); } }
    F.wasserstelle = q.p.netz.K.find((k) => k.id === 'burg') || O.hafen || O.dorf; F.kippe = ausfluss && O.hoehle ? { x: ausfluss.x, z: ausfluss.z } : null; if (ausfluss) { const a = talwaerts(h, ausfluss.x, ausfluss.z, 18); F.fahne = { x: ausfluss.x + Math.sin(a) * 34, z: ausfluss.z + Math.cos(a) * 34, r: 62 }; }
  }
  /** Bauten setzen, nachdem die Bauhütte die Welt betreten hat und bevor der Boden steht */
  baue() { if (!this.p) return; const weg = new Set(this.hier.weg); for (const q of this.L) if (!weg.has(q.id)) this.setz(q); this._umbau(true); this.place.laufe(true); this.leute.betritt(); this.sound?.heimat?.('kueste'); }
  setz(q) { const S = this.S, W = S.platzAn(q.d, q.x, q.z, q.dreh); if (q.y !== undefined) W.y = q.y; if (q.eben) { const [v, R, B] = q.eben; q.eb = { x: q.x + Math.sin(q.dreh) * v, z: q.z + Math.cos(q.dreh) * v, y: W.y, R, B }; } const b = S.bauh.ding({ d: q.d, W, sofort: true, name: q.name || null, r: q.id, eb: q.eb }); if (!b) return null; this.B.set(q.id, b); this.Q.set(q.id, b.g.d); return b; }
  nimm(id) { const b = this.B.get(id); if (!b) return; this.B.delete(id); this.Q.delete(id); this.S.bauh.streiche(b); }
  raus() { this.leute.raeume(); for (const id of [...this.B.keys()]) this.nimm(id); this.spuren?.dispose(); this.spuren = null; this.B.clear(); this.Q.clear(); this.stand = null; this._lauf = false; if (this.hier) this.hier.wall = Date.now(); this.place = null; this.i = null; if (this.halte) return; this.p = null; this.weltId = null; this.hplan = null; }

  // ───────────────────────────────────────────────────────────── Aus der Lage wird Welt ──
  /** Stücke, die es nur in bestimmten Lagen gibt: fließender Bach, Stege darüber, die Rast der Schildkröte */
  _umbau(erst = false) {
    const F = this.folge(), st = `${F.kanal}${F.dienst}`; if (this.stand === st || !this.p) return; this.stand = st; const { bach, O } = this.p, soll = new Map(), rein = (q) => soll.set(q.id, q); if (this.trog) rein({ id: `trog${F.kanal}`, d: { r: 'laufbrunnen', lt: { volk: 'kalk', voll: F.kanal } }, x: this.trog.x, z: this.trog.z, dreh: this.trog.dreh });
    if (F.kanal && bach) { for (const [i, s] of (this.stege || []).entries()) rein({ id: `steg${i}`, d: { r: 'bohlensteg', lt: { volk: 'steg' } }, x: s.x, z: s.z, y: s.y, dreh: s.a, name: null }); }
    if (F.dienst && this.rast) rein({ id: 'rast', d: { r: 'tierrast', lt: { volk: 'steg' } }, x: this.rast.x, z: this.rast.z, dreh: this.rast.dreh }); void O; for (const id of [...this.B.keys()]) if (/^(steg\d|rast|trog)/.test(id) && !soll.has(id)) this.nimm(id); for (const [id, q] of soll) if (!this.B.has(id) && !this.hier.weg.includes(id)) this.setz(q); void erst;
  }
  /** Stetige Größen: Wasser im Bach, Spiegel im Brunnen, Zustand des Riffs */
  _anwenden(gleich = false) {
    const Z = this.lage, F = this.folge(); this.bach = gleich ? F.kanal : klemm((this.bach || 0) + Math.sign(F.kanal - (this.bach || 0)) * 0.004, 0, 1); if (Math.abs(this.bach - F.kanal) < 0.005) this.bach = F.kanal; spurU.uSpurN.value.x = this.bach;
    // Kommt das Wasser, steigt es aus dem Bett herauf
    if (this.bett && this.place && (this.bett.voll !== this.bach || !this._lauf)) { this.bett.voll = this.bach; this._lauf = !!this.place.terrain?.meer; this.place.laufe(); }
    spurU.uSpurN.value.y = klemm(0.12 + 0.88 * Math.max(Z.brunnen, 0.45 * F.dienst), 0, 1); if (this.place?.meer && this.fahne) { const L = (this._leid ||= [{ x: 0, z: 0, r: 0, krank: 0, truebe: 0 }]), q = L[0]; q.x = this.fahne.x; q.z = this.fahne.z; q.r = this.fahne.r; q.krank = klemm(1.05 * (1 - Z.riff), 0, 1); q.truebe = F.suess < 0.1 ? 0 : F.suess; this.place.meer.leid = L; }
    if (gleich || Math.abs((this._spiegel ?? -1) - Z.brunnen) > 0.02) { this._spiegel = Z.brunnen; if (!gleich) this.S._seen(); }
  }
  /** Gewässer dieser Region für place.gewaesser: der Brunnenschacht */
  seen() { const O = this.p?.O; if (!O?.dorf || !this.place || this.hier.weg.includes('brunnen')) return []; const y = this.B.get('brunnen')?.y ?? this.h(O.dorf.x, O.dorf.z), sp = y - 6.7 + 5.45 * this.lage.brunnen; return [{ id: 'brunnen', x: O.dorf.x, z: O.dorf.z, r: 1.95, art: 'brunnen', spiegel: sp, tief: Math.max(0.35, sp - (y - 7.1)) }]; }
  _zeit(h, still = false) { const N = weiter(this.lage, h); if (still) return; for (const k of N) { this.S.spiel.sage(t(`rgE_${k}`), 6200); if (k === 'brunnen_voll') this.sound?.spielton?.({ art: 'glocke', stufe: 4, x: this.p.O.dorf.x, y: 14, z: this.p.O.dorf.z, v: 0.7 }); this.S.spiel.funke?.(1); } }

  // ─────────────────────────────────────────────────────────────────────── Jedes Bild ──
  frame(dt, L, nah) {
    if (!this.p || !this.place) return; this.t += dt; this._zeit(dt / STUNDE); if ((this.pruefT -= dt) < 0) { this.pruefT = 1.5; this._abgleich(); this._umbau(); this.hier.wall = Date.now(); } this._anwenden(); this._treibe(dt); this.leute.frame(dt, L, nah); this.signal.frame(dt, L); this.zwei.frame(dt, L, nah); this._zeichen(L, nah); this._schildkroete(dt, L, nah); this._toene();
  }
  /** Hat der Spieler etwas abgerissen oder umgebaut? Dann gehört es ihm, und der Plan setzt es nie wieder */
  _abgleich() { const da = this.S.bauh.s.L; for (const [id, b] of this.B) { if (da.includes(b) && !b.ab && b.g.d === this.Q.get(id)) continue; this.hier.weg.push(id); this.B.delete(id); this.Q.delete(id); if (da.includes(b)) b.r = undefined; } }
  /** Räder drehen sich so schnell wie das, was sie treibt */
  _treibe(dt) {
    const H = this.S.bauh, wind = klemm((atmo.uWind.value - 0.2) / 1.5, 0.08, 1.2), V = { bach: this.bach, wind, treten: Math.max(0, Math.sin(this.t * 0.13)) * 0.6 }; for (const b of this.B.values()) { const R = H.R.get(b.i); if (!R?.punkte) continue; const G = (R.nah || R.fern)?.W.U.uGl?.value; if (!G) continue; for (const q of R.punkte) if (q[0] === 'trieb') { const g = G[q[1] * 2 - 1]; if (!g) continue; b.dw = (b.dw || 0) + dt * (V[q[3]] ?? 0) * 0.9 * q[2]; g.w = (b.dw % TAU) / Math.max(0.5, H.uhr); } }
  }
  _toene() { const S = this.sound, D = S?.dauer; if (!D) return; const P = this.S.app.player.pos, da = (n, o, y, v = 1, r = 70) => { if (o && Math.hypot(o.x - P.x, o.z - P.z) < r) D.call(S, n, { x: o.x, y, z: o.z, v }); }, { O } = this.p, V = this.p.viertel, h = (o) => this.h(o.x, o.z) + 1; if (this.bach > 0.1) { if (O.muehle) da('muehlrad', O.muehle, h(O.muehle), this.bach); const B = this.p.bach; let b = null, bd = 60; for (let i = 0; i < B.length; i += 6) { const d = Math.hypot(B[i][0] - P.x, B[i][1] - P.z); if (d < bd) { bd = d; b = B[i]; } } if (b) D.call(S, 'kanal', { x: b[0], y: b[2] + 0.3, z: b[1], v: 0.7 * this.bach }); } if (this.trog && this.folge().kanal) da('laufbrunnen', this.trog, h(this.trog), this.bach); if (this._saeuft > this.t && this.kippe) da('trinken', this.kippe, h(this.kippe) + 1); const tag = this.uhr > 7 && this.uhr < 18; for (const v of V) { if (v.art === 'pfahl') da('hafen', v, 1, 0.8, 80); if (v.art === 'werft' && tag) da('werft', v, h(v), 0.8, 80); } if (tag) da('steinbruch', O.bruch, O.bruch ? h(O.bruch) : 0, 0.8, 80); if (P.y < this.sea - 1) { da('riff', this.fahne, -6, 0.3 + 0.7 * this.lage.riff, 90); da('tangfeld', O.meer, -5, 0.6, 60); } const w = V.find((v) => weit(v, P) < v.R + 12), volk = P.y < this.sea - 1.5 && O.meer && weit(O.meer, P) < 45 ? 'meer' : w ? w.volk : O.dorf && weit(O.dorf, P) < 42 ? 'kalk' : null; if (volk && this.t > (this._vT || 0)) { this._vT = this.t + 9; S.wunsch?.({ volk, dauer: 30 }); } }

  // ───────────────────────────────────────────────────────────────────── Sehen und Reden ──
  /** Etwas mit eigenen Augen gesehen. Beim ersten Mal steht dabei, was man sieht, nie was man tun soll */
  sieht(k, still = false) { const Z = this.lage; if (Z.kennt[k]) return false; Z.kennt[k] = Number(Z.t.toFixed(1)) || 0.1; if (!still) { this.S.spiel.sage(t(`rgZ_${k}`), 3600 + t(`rgZ_${k}`).length * 52); this.sound?.zeichen?.('entdeckt'); } this.S.spiel.sichere?.(true); return true; }
  _zeichen(L, nah) {
    const Z = this.lage, F = this.folge(), P = this.S.app.player.pos, { O } = this.p, d = (o) => Math.hypot(o.x - P.x, o.z - P.z), hin = (o, y, r, was, tu) => { if (d(o) < r + 3) nah.push({ x: o.x, y, z: o.z, r, was, tu }); }; void L; const offen = !F.kanal && !F.dienst;
    // Am Brunnen zählt der Abstand zur Brüstung, nicht zur Mitte: Sonst gewinnt jeder, der danebensteht
    if (O.dorf && !this.hier.weg.includes('brunnen')) { const y = this.h(O.dorf.x + 3, O.dorf.z) + 1, e = Math.max(0.01, d(O.dorf)), q = { x: O.dorf.x + ((P.x - O.dorf.x) / e) * Math.min(1.7, e), z: O.dorf.z + ((P.z - O.dorf.z) / e) * Math.min(1.7, e) }; if (!Z.kennt.brunnen && offen) hin(q, y, 2.4, 'rgSehen', () => this.sieht('brunnen')); else if (F.kanal && Z.brunnen > 0.3) hin(q, y, 2.2, 'rgSehen', () => this.S.spiel.sage(t('rgSchachtNass'), 5200)); else hin(q, y, 2.2, 'rgHinab', () => this.inHoehle('schacht')); }
    if (O.hoehle) hin({ x: O.hoehle.x, z: O.hoehle.z }, Math.max(this.h(O.hoehle.x, O.hoehle.z), 1.4) + 1.2, 3.4, 'rgHinein', () => this.inHoehle('tor')); if (offen) { if (O.quelle && d(O.quelle) < 8) this.sieht('quelle'); if (!Z.kennt.bach && this.p.bach) for (let i = 8; i < this.p.bach.length; i += 3) { const b = this.p.bach[i]; if (Math.hypot(b[0] - P.x, b[1] - P.z) < 2.4) { this.sieht('bach'); break; } } if (P.y < this.sea - 1.2 && this.fahne) { const w = Math.hypot(this.fahne.x - P.x, this.fahne.z - P.z); if (w < this.fahne.r * 0.95 && P.y < this.sea - 2.2) this.sieht('riff'); if (this.kippe && Math.hypot(this.kippe.x - P.x, this.kippe.z - P.z) < 16) this.sieht('fahne'); } }
  }
  rede(q) {
    const sp = this.S.spiel, D = REDE[q.b]; if (!D) return; const Z = this.lage, F = this.folge(), i = l() === 'de' ? 0 : 1, zu = () => sp._redeZu(), sag = (text, W) => { sp.karte(this.leute.titel(q), text, W); sp.redet = { wer: null, p: q, wohner: q }; const S = { i: 900 + q.i, a: q.s % 97, g: q.art === 'f' ? 0 : 1, s: 0.3, z: [0.5, 0.5, 0.5, 0.5, 0.5], _p: q, _y: q.y || 0, o: null, n: q.n }; try { sp._sprich(S, text, null); } catch { /* dann ohne Stimme */ } }, bis = [t('rgBis'), zu];
    q.war = (q.war || 0) + 1; Z.sprach[q.b] = Number(Z.t.toFixed(1)) || 0.1; const W = [...this.zwei.fragen(q), bis]; if (F.kanal || F.dienst) { sag(D[F.kanal ? 'kanal' : 'dienst'][i], W); return; } if (q.b === 'bootsbauer' && this.kroeteDa() && (Z.kennt.rinne || Z.sprach.bootsbauer_w) && !Z.bohle && !Z.rinne) W.unshift([t('rgBohle'), () => { Z.bohle = 1; sp.sichere?.(true); sag(t('rgBohleDa'), [[t('rgWo'), () => { zu(); this.zeige('rinne'); }], bis]); }]); W.unshift([t('rgWasser'), () => { if (q.b === 'bootsbauer') Z.sprach.bootsbauer_w = 1; const w = q.b === 'bootsbauer' && !this.kroeteDa() ? REDE.haendler : D; sag(w.wasser[i], [[t('rgWo'), () => { zu(); this.zeige(w.zeigt); }], ...(q.b === 'bootsbauer' && this.kroeteDa() && !Z.bohle && !Z.rinne ? [[t('rgBohle'), () => { Z.bohle = 1; sp.sichere?.(true); sag(t('rgBohleDa'), [[t('rgWo'), () => { zu(); this.zeige('rinne'); }], bis]); }]] : []), bis]); }]);
    sag(ahnt(Z) && q.war === 1 ? D.wasser[i] : D.alltag[(q.war - 1) % D.alltag.length][i], W);
  }
  /** Zeigt am Rand des Bilds, wo etwas liegt */
  zeige(k) { const { O } = this.p, w = k === 'rinne' ? this.kroeteDa() : null, q = { brunnen: O.dorf, bach: O.muehle || O.dorf, quelle: O.quelle, riff: this.fahne, fahne: this.kippe, spur: O.hoehle, einsturz: O.hoehle, schuetz: O.hoehle, spalt: O.hoehle, rast: this.rast }[k] || w; if (q) this.S.zeige(q.x, (this.h?.(q.x, q.z) || 0) + (w ? 16 : 2), q.z, 60); }

  // ──────────────────────────────────────────────────────────── Die wandernde Zisterne ──
  /** Das Tier, das die Zisterne trägt – wenn es noch da und zu Fuß oder schwimmend zu erreichen ist */
  kroeteDa() { const w = this.S.wesen.L.find((q) => q.fest === 'kroete' && q.welt === this.weltId); if (!w || !this.p) return null; const { A } = this.p; return A.drin(w.x, w.z, -40) || Math.hypot(w.x, w.z) < 700 ? w : null; }
  _schildkroete(dt, L, nah) {
    const Z = this.lage, F = this.folge(), w = this.kroeteDa(), P = this.S.app.player.pos, sp = this.S.spiel; if (!w || F.kanal || !this.kippe) { if (w?.dienst) { w.dienst = 0; w.modus = 'streift'; } return; } const d = Math.hypot(w.x - P.x, w.z - P.z), auf = this.S.wesen.bord.auf?.(w);
    if (F.dienst) { // Hin und her zwischen Klippe und Rast, auch wenn niemand zusieht
      w.dienst = 1; const Q = this.rast && this.wartepunkt(this.rast), K = this.wartepunkt(this.kippe); if (!Q || !K) return; const u = Z.t / 5, hin = Math.floor(u) % 2 ? Q : K, her = hin === Q ? K : Q; if (d > 150) { const f = Math.min(1, (u % 1) * 1.5); w.x = her.x + (hin.x - her.x) * f; w.z = her.z + (hin.z - her.z) * f; w.y = Math.max(this.h(w.x, w.z), this.sea - 0.35 * w.h); w.yaw = Math.atan2(hin.x - her.x, hin.z - her.z); } if (w.modus !== 'zieht' || w.zx !== hin.x) { w.modus = 'zieht'; w.eile = 1.3; w.zx = hin.x; w.zz = hin.z; w.hx = hin.x; w.hz = hin.z; } return; }
    // Oben an der Zisterne wird gerichtet und gelenkt. Wer lieber geht, führt sie vom Boden aus, vorn beim Kopf
    const Q = auf ? this._stelle(w, 'zisterne') : null, ziel = Z.rinne ? this.wartepunkt(Z.tank < 1 ? this.kippe : this.rast) : null, zieht = w.modus === 'zieht' && ziel && w.zx === ziel.x;
    if (!auf) this._bord = 0; else if (Q && !this._bord) { this._bord = 1; if (Z.bohle || (ziel && !zieht)) this.S.zeige(Q.x, Q.y + 1.8, Q.z, 45); } if (this._bord && sp.zeigOrt && Q) Object.assign(sp.zeigOrt, { x: Q.x, y: Q.y + 1.8, z: Q.z });
    if (Q && !Z.rinne) nah.push({ x: Q.x, y: Q.y + 1, z: Q.z, r: 3.8, was: Z.bohle ? 'rgRinne' : 'rgRinneOhne', tu: () => { if (!Z.bohle) { this.sieht('rinne', true); sp.sage(t('rgRinneText'), 9000); return; } Z.bohle = 0; Z.rinne = 1; this.sound?.zeichen?.('rad_dreht'); sp.sage(t('rgRinneDa'), 7600); sp.sichere?.(true); } });
    if (Q && ziel && !zieht) nah.push({ x: Q.x, y: Q.y + 1, z: Q.z, r: 3.8, was: Z.tank < 1 ? 'rgZurKlippe' : 'rgZumDorf', tu: () => { w.modus = 'zieht'; w.eile = GEHT / Math.max(0.2, w.l.v); w.zx = w.hx = ziel.x; w.zz = w.hz = ziel.z; sp.sage(t('rgUnterwegs'), 5200); } });
    if (w.modus === 'zieht' && !w.obj && ziel) { const e = Math.hypot(w.zx - w.x, w.zz - w.z); if (e > 10) { w.x += ((w.zx - w.x) / e) * GEHT * dt; w.z += ((w.zz - w.z) / e) * GEHT * dt; w.yaw = Math.atan2(w.zx - w.x, w.zz - w.z); } }
    if (!auf && ziel && d < 40 && w.modus !== 'folgt' && !zieht) { const v = w.h * 0.95, x = w.x + Math.sin(w.yaw) * v, z = w.z + Math.cos(w.yaw) * v; nah.push({ x, y: P.y + 1, z, r: 5.5, was: 'rgFolgt', tu: () => { w.modus = 'folgt'; sp.sage(t('rgFuehren'), 4600); } }); }
    if (!ziel) return; const da = Math.hypot(w.x - ziel.x, w.z - ziel.z) < 5 + 0.55 * w.h;
    if (Z.tank < 1 && (da || (Z.tank > 0 && Math.hypot(w.x - this.kippe.x, w.z - this.kippe.z) < 40))) { // Sie trinkt, und oben quillt es durch den Panzer in die Zisterne
      if (!Z.tank) sp.sage(t('rgFuellt'), 5200); Z.tank = Math.min(1, Z.tank + dt / 14); this._saeuft = this.t + 0.5; w.modus = 'bleibt'; w.t = 2; const q = this._stelle(w, 'zisterne'), s = Math.sin(w.yaw), c = Math.cos(w.yaw), v = w.h * 1.02; for (let i = 0; i < 18; i++) { const u = (i / 18 + this.t * 0.8) % 1, a = i * 2.4; if (q) L.punkt(q.x + Math.sin(a) * 0.9 * u, q.y + 0.8 + 6.4 * u * (1 - u), q.z + Math.cos(a) * 0.9 * u, 0.34, [0.75, 0.92, 1], 0.75); if (i < 8) L.punkt(w.x + s * v + Math.sin(a) * 1.4 * u, Math.max(this.sea, w.y) + 0.2 + 0.7 * u * (1 - u) * 4, w.z + c * v + Math.cos(a) * 1.4 * u, 0.3, [0.8, 0.94, 1], 0.6 * (1 - u)); }
      if (Z.tank >= 1) { sp.sage(t('rgVoll'), 8000); if (!auf && this.rast) this.zeige('rast'); sp.sichere?.(true); }
    } else if (Z.tank >= 1 && da && this.rast) { Z.dienst = 1; Z.wann.dienst = Z.t; w.modus = 'bleibt'; w.t = 8; this._umbau(); sp.sage(t('rgRastDa'), 8000); this.sound?.zeichen?.('wasser_kommt'); sp.funke?.(3); sp.sichere?.(true); }
  }
  /** Eine benannte Stelle auf dem Tier, in der Welt */
  _stelle(w, id) { const q = (w.obj?.M.punkte || []).find((p) => p[0] === id); if (!q) return null; const c = Math.cos(w.yaw), s = Math.sin(w.yaw); return { x: w.x + q[1] * c + q[3] * s, y: w.y + q[2], z: w.z - q[1] * s + q[3] * c }; }
  /** Wo ein großes Tier bei o stehen kann: flach, knapp über dem Wasser, so nah wie möglich */
  wartepunkt(o) { if (!o) return null; if (o.vor) return o.vor; let b = null, bd = 1e9; for (let r = o === this.rast ? 19 : 12; r < 58; r += 2) for (let k = 0; k < 24; k++) { const x = o.x + Math.sin(k * 0.2618) * r, z = o.z + Math.cos(k * 0.2618) * r, y = this.h(x, z) - this.sea; if (y < 0.35 || y > 2.6 || Math.hypot(this.h(x + 4, z) - this.h(x - 4, z), this.h(x, z + 4) - this.h(x, z - 4)) / 8 > 0.24) continue; if (r < bd) { bd = r; b = { x, z }; } } return (o.vor = b || { x: o.x, z: o.z }); }

  // ───────────────────────────────────────────────────────────────────────── Die Höhle ──
  inHoehle(tor) { return hinab(this, tor); }
  ausHoehle(id) { const { O } = this.p, D = O.dorf, T = O.hoehle; return hinauf(this, id === 'schacht' && D ? { x: D.x + 4.2, z: D.z + 3.4, be: Math.atan2(4.2, -3.4) } : { x: T.x + Math.sin(T.dreh) * 1.7, z: T.z + Math.cos(T.dreh) * 1.7, be: Math.atan2(Math.sin(T.dreh), -Math.cos(T.dreh)) }); }
  /** Merkt sich, wo die Brocken liegen */
  steine(L) { this.lage.steine = L.map((s) => [Number(s.x.toFixed(2)), Number(s.z.toFixed(2))]); }
  schuetzAuf(H) { const Z = this.lage, sp = this.S.spiel; if (Z.schuetz) return; Z.schuetz = 1; Z.wann.kanal = Z.t; this.sound?.zeichen?.('wasser_kommt'); H._wasser(); this.S.app.rig.shake?.(0.18); sp.sage(t('rgAuf'), 9000); sp.funke?.(3); sp.sichere?.(true); }
  /** Was man unten sieht, und wie es klingt */
  hoehleFrame(H, dt, L, nah, P) {
    this.t += dt; this._zeit(dt / STUNDE, true); const Z = this.lage, N = H.netz, F = this.folge(), bei = (id, r) => { const k = N.punkt(id); return Math.hypot(k.x - P.x, k.z - P.z) < r; }; if (!F.kanal && !F.dienst) { if (N.feucht(P.x, P.z) > 0.12 || bei('schichten', 9)) this.sieht('spur'); if (bei('spalt', 8)) this.sieht('spalt'); if (bei('einsturz', 9.5)) this.sieht('einsturz'); if (Math.hypot(H.sch.x - P.x, H.sch.z - P.z) < 3.2) this.sieht('schuetz'); } void nah; void L; void Z;
    const S = this.sound, D = S?.dauer; if (D) { const k = N.punkt('quellkammer'), s = N.punkt('spalt'), e = N.punkt('einsturz'), h = N.punkt('schichten'); D.call(S, 'quelle', { x: k.x, y: k.y + 1, z: k.z, v: 1 }); D.call(S, 'kanal', F.kanal ? { x: H.sch.x, y: H.sch.y + 0.5, z: H.sch.z, v: 1 } : { x: (s.x + e.x) / 2, y: s.y + 0.5, z: (s.z + e.z) / 2, v: 0.7 }); D.call(S, 'sickern', { x: h.x, y: h.y + 3, z: h.z, v: 0.8 }); }
  }
}
