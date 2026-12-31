// Was man unten hört.
//
// In der Dunkelheit ist das Ohr das wichtigste Sinnesorgan. Jedes Geräusch hat darum einen Ort, und der Raum antwortet: Man
// hört, wie weit etwas weg ist, ob es in einem engen Gang steht oder in einer Halle, ob eine Tür dazwischen ist – und ob es
// näher kommt. Die Geräusche selbst kommen aus musik/geraeusche.js: Atem, Angeln, Holz und Klopfen sind Aufnahmen, der Rest ist
// gerechnet. Hier bekommen sie Ort und Raum. Darunter liegt die Musik der Tiefe (musik/unruhe.js), gespielt von echten Saiten,
// gestrichenem Metall und Kehlen.
//
// Vor dem Schreck fehlt etwas: Die Saiten fallen weg, die Luft steht, selbst das Herz schlägt leiser. Erst dann kommt der Schlag – ein Haufen aus vielen Streichern,
// Blech und Trommel. Danach pfeifen die Ohren, und für ein paar Atemzüge hört man alles wie durch Watte. Erschrecken soll der
// Gegensatz, nicht die Lautstärke: Lauter als −1 dBFS wird es nie.

import { neu } from '../../../infinity/schalter.js';
import { bus } from '../../../core/events.js';
import { Werkbank } from '../musik/werkbank.js';
import { GERAEUSCHE } from '../musik/geraeusche.js';
import { UNTERRAEUME, ZIMMERKLANG } from '../musik/raeume.js';
import { STIMMUNGEN } from '../musik/stile.js';
import { Unruhe } from '../musik/unruhe.js';
import { Ablauf } from '../musik/spiele.js';
import { Hallweg } from '../musik/hallweg.js';

const R = Math.random, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), zw = (a, b) => a + (b - a) * R(), DECKE = 0.89;
/** Was zuerst bereitliegen muss. Der Rest kommt, wenn er gebraucht wird oder nichts zu tun ist */
const ZUERST = ['schlag', 'saug', 'erde', 'dielen', 'lampe', 'atem', 'klopf', 'tuer', 'schleifen', 'tropfen', 'herz', 'zug', 'sausen', 'stapf', 'klicken', 'schrei', 'sog', 'knarz', 'fluestern', 'tick', 'kamin', 'krallen', 'gelenk', 'steine', 'holz', 'krabbeln', 'vorbei', 'fliesen', 'teppich', 'schutt', 'marmor', 'wasser', 'zu', 'knall', 'scheibe', 'rahmen', 'funke', 'schluss', 'rohr', 'moebel', 'summen', 'weinen', 'beben', 'aechzen', 'gong'];
const SOFORT = 16;                                                                           // so viele davon ganz am Anfang in allen Fassungen
/** Böden: Geräusch, Lautstärke, Tempo. Unbekanntes klingt nach Erde */
const BOEDEN = { dielen: ['dielen', 1], fliesen: ['fliesen', 0.8], marmor: ['marmor', 0.8], teppich: ['teppich', 1.1], erde: ['erde', 1], fels: ['erde', 1], quader: ['marmor', 0.7], bretter: ['dielen', 1], schutt: ['schutt', 0.9], scherben: ['schutt', 1], wasser: ['wasser', 0.9] };

export class Untenton {
  /** @param {object} scape Soundscape der App @param {object} o { bank: Werkbank zum Mitbenutzen, komponist: für Lieder und Stimmungen, die er selbst gefunden hat } */
  constructor(scape, { bank = null, komponist = null } = {}) {
    this.s = scape; this.kom = komponist; const c = (this.c = scape.ctx); this.an = !!c; if (!c) return; this.bank = bank || new Werkbank(c); this.eigen_ = !bank; const g = (v, ziel) => { const x = c.createGain(); x.gain.value = v; if (ziel) x.connect(ziel); return x; };
    // Ausgang: erst ein Verdichter, dann eine Decke, durch die nichts hindurchkommt
    const l = c.createDynamicsCompressor(), vor = g(0.5), decke = c.createWaveShaper(); l.threshold.value = -12; l.knee.value = 8; l.ratio.value = 9; l.attack.value = 0.0015; l.release.value = 0.2; { const n = 2049, K = new Float32Array(n); for (let i = 0; i < n; i++) { const x = ((i / (n - 1)) * 2 - 1) * 2, a = Math.abs(x); K[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + (DECKE - 0.6) * Math.tanh((a - 0.6) / (DECKE - 0.6))); } decke.curve = K; } this.out = g(0); this.out.connect(l); l.connect(vor); vor.connect(decke); decke.connect(scape.master); this.grenze = l; this.fest = [l, vor, decke]; this.out.gain.setTargetAtTime(1, c.currentTime, 1.2);
    // Alles, was von draußen kommt, läuft durch die Watte; Herz und Ohrensausen nicht
    this.watte = c.createBiquadFilter(); this.watte.type = 'lowpass'; this.watte.frequency.value = 19000; this.watte.Q.value = 0.4; this.watte.connect(this.out); this.welt = g(1, this.watte); this.bett = g(1, this.welt); this.innen = g(1, this.out); this.hall = new Hallweg(c, this.watte, this.bank); this.hall.setz('stollen'); scape.unten = this;
    // Auch die Stimmen antworten im selben Raum: Der Hall der App ruht, solange man unten ist
    scape.raumhall?.gib(); const H = scape.reverb; if (H?.input && H.ok && H.slots) { try { H.input.disconnect(); for (const s of H.slots) { s.linked = false; s.g.gain.setTargetAtTime(0, c.currentTime, 0.2); } H.ok = false; H.input.connect(this.hall.ein); this.geliehen = H; } catch { /* dann bleibt es beim alten Hall */ } }
    this.musik = new Unruhe(c, this.bett, this.hall.ein, this.bank); this.kreise = []; this.luft = g(0, this.bett); this.luftF = c.createBiquadFilter(); this.luftF.type = 'lowpass'; this.luftF.frequency.value = 900; this.luftF.connect(this.luft); this.pfeif = g(0, this.innen);
    this.herzT = 0; this.tropfT = 1; this.kleinT = 9; this.taub = 0; this.letzt = {}; this.wege = new Set(); this.D = new Map(); this.boden = 'erde'; this.t = 0; this.stillBis = 0; this.sicher = 0; this._lade(); this._ab = bus.on?.('wesen:tritt', (k) => this.eigen(k));
  }
  async _lade() { const B = this.bank; try { for (const n of ZUERST.slice(0, SOFORT)) await Promise.all(Array.from({ length: GERAEUSCHE[n].v }, (_, v) => B.geraeusch(n, v))); if (!this.an) return; for (const [n, ziel] of [['zug', this.luftF], ['sausen', this.pfeif]]) { const b = B.geraeuschDa(n), s = b && this.c.createBufferSource(); if (!s) continue; s.buffer = b; s.loop = true; s.connect(ziel); s.start(); this.kreise.push(s); } this._stueck('unterwelt').then((q) => q && this.an && this.musik.setz(q.g)).catch(() => {}); await this.musik.lade(); for (const n of ZUERST.slice(SOFORT)) for (let v = 0; v < Math.min(2, GERAEUSCHE[n].v); v++) { if (!this.an) return; await B.geraeusch(n, v); } } catch (e) { console.info('[unten] Ton', e?.message || e); } }

  // ─────────────────────────────────────────────────────────────────────── Ort und Raum ──

  /** Wo man ist. art: gang, stollen, hoehle, halle, flur, zimmer, bad, kapelle – oder eine Zimmerart aus haus.js. groesse: 0.6 klein … 1.8 groß */
  raum(art, groesse = 1) { if (!this.an) return; this._raumT = this.t; this.hall.setz(UNTERRAEUME[art] ? art : ZIMMERKLANG[art] || 'zimmer', groesse); }
  /** Wie viel zwischen hier und dort liegt: 0 nichts … 1 eine geschlossene Tür oder Wand. Wird von außen gesetzt: ton.hinterBei = (x, z, y) => 0…1 */
  _hinter(x, y, z) { try { return klemm(Number(this.hinterBei?.(x, z, y)) || 0, 0, 1); } catch { return 0; } }
  /** Worauf dort gegangen wird. Von außen: ton.bodenBei = (x, z) => 'dielen' | 'fliesen' | 'marmor' | 'teppich' | 'erde' | 'schutt' | 'wasser' */
  _boden(x, z, b) { if (b) return b; try { return this.bodenBei?.(x, z) || this.boden; } catch { return this.boden; } }
  /** Ein Ort im Raum. @returns Eingang; räumt sich nach dauer Sekunden selbst weg. hinter: 0…1 überstimmt hinterBei */
  _da(x, y, z, dauer, hall = 0.7, nah = 1.6, hinter = null) {
    const c = this.c, g = c.createGain(), p = c.createPanner(), f = c.createBiquadFilter(), w = c.createGain(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = nah; p.rolloffFactor = 1.15; if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); const K = this.s.kopfOrt, l = K ? Math.hypot(x - K[0], z - K[1]) : 8, h = hinter ?? this._hinter(x, y, z);
    f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = klemm((11000 - l * 230) * (1 - h) ** 2.2 + 330 * h, 260, 12000); g.connect(f); f.connect(p); p.connect(this.welt); w.gain.value = hall * (1 - 0.45 * h) * Math.min(1, (nah + 0.6) / (nah + 0.3 * l)); f.connect(w); w.connect(this.hall.ein); g.gain.value = 1 - 0.45 * h; const weg = () => { if (!this.wege.delete(weg)) return; for (const q of [g, f, p, w]) try { q.disconnect(); } catch { /* schon weg */ } }; this.wege.add(weg); setTimeout(weg, (dauer + 1) * 1000); g.pan = p; return g;
  }
  /** Spielt eine Fassung eines Geräuschs in einen Eingang. @returns {boolean} lag es schon bereit? */
  _spiel(ziel, name, { t = 0, v = 1, tempo = 1, von = 0, wie = null } = {}) {
    const G = GERAEUSCHE[name], c = this.c; let k = wie ?? Math.floor(R() * G.v), b = null; if (wie === null && k === this.letzt[name]) k = (k + 1) % G.v; for (let i = 0; i < G.v && !b; i++) { b = this.bank.geraeuschDa(name, (k + i) % G.v); if (b) k = (k + i) % G.v; } if (!b) { this.bank.geraeusch(name, k).catch(() => {}); return false; } if (!this.bank.geraeuschDa(name, (k + 1) % G.v) && G.v > 1 && R() < 0.5) this.bank.geraeusch(name, (k + 1) % G.v).catch(() => {}); this.letzt[name] = k; const s = c.createBufferSource(), g = c.createGain(), t0 = c.currentTime + t; s.buffer = b; s.playbackRate.value = tempo * zw(0.97, 1.03); g.gain.value = v; s.connect(g); g.connect(ziel); s.start(t0, von); s.onended = () => { s.disconnect(); g.disconnect(); }; return true;
  }
  get kann() { return this.an && this.c.state === 'running'; }
  /** Kurzform: ein Geräusch an einem Ort */
  _an(name, x, y, z, { l = 3, hall = 0.8, nah = 1.8, hinter = null, ...o } = {}) { if (!this.kann) return null; const d = this._da(x, y, z, l + (o.t || 0), hall, nah, hinter); this._spiel(d, name, o); return d; }

  // ─────────────────────────────────────────────────────────────────────────── Schritte ──

  /** Ein Schritt. schwer 0…1; boden und wer dürfen fehlen */
  tritt(x, y, z, schwer = 0.5, boden = null, wer = null) {
    if (!this.kann) return; if (wer) { this.schrittVon(wer, x, y, z, schwer > 0.8 ? 1 : 0, boden); return; } const [n, v] = BOEDEN[this._boden(x, z, boden)] || BOEDEN.erde, d = this._da(x, y, z, 1.4, 0.75, 1.6); this._spiel(d, n, { v: v * (0.5 + 0.8 * schwer), tempo: 1.12 - 0.22 * schwer }); if (schwer > 0.45) this._spiel(d, 'stapf', { v: 0.6 * (schwer - 0.3), tempo: 1.1 });
  }
  /** Die Schritte derer, die hier wohnen. eile: 0 sie suchen … 1 sie jagen */
  schrittVon(art, x, y, z, eile = 0, boden = null) {
    if (!this.kann) return; const [n, v] = BOEDEN[this._boden(x, z, boden)] || BOEDEN.erde, d = this._da(x, y, z, 2, 0.8, 2.1); switch (art) {
      case 'langbein': this._spiel(d, 'gelenk', { v: 0.75 + 0.3 * eile, tempo: 0.86 + 0.16 * eile }); this._spiel(d, n, { t: 0.29, v: v * 0.7, tempo: 0.74 }); if (R() < 0.12) this._spiel(d, 'knarz', { t: 0.4, v: 0.3, tempo: 0.8 }); break;
      case 'lauscher': this._spiel(d, 'stapf', { v: 0.8 + 0.5 * eile, tempo: 0.92 + 0.1 * eile }); this._spiel(d, n, { t: 0.01, v: v * 0.6, tempo: 0.82 }); if (R() < 0.1 + 0.12 * eile) this._spiel(d, 'atem', { v: 0.5, tempo: 1 + 0.5 * eile }); break;
      case 'kriecher': this._spiel(d, 'krallen', { v: 0.9 + 0.4 * eile, tempo: 0.9 + 0.35 * eile }); if (R() < 0.1) this._spiel(d, 'knarz', { v: 0.45 }); break;
      default: this._spiel(d, 'saug', { v: 1.1, tempo: 0.88 }); this._spiel(d, n, { v: v * 0.5, tempo: 0.94 }); if (eile) this._spiel(d, 'saug', { t: 0.09, v: 0.8, tempo: 0.8 }); }
  }
  /** Die eigenen Arme: weich, saugend, und der Boden gibt seine Farbe dazu */
  eigen(k = 0.3) { if (!this.kann || !this.kopf) return; const leise = neu.krakenklang ? 0.5 * (this.pegel?.() ?? 1) : 1, t = this.c.currentTime; if (t - (this._eT || 0) < (neu.krakenklang ? 0.24 : 0.085)) return; this._eT = t; if (leise < 0.02) return; const g = this.c.createGain(), w = this.c.createGain(), [n, v] = BOEDEN[this._boden(this.kopf[0], this.kopf[2])] || BOEDEN.erde, s = klemm(k, 0.1, 1); w.gain.value = 0.55; g.gain.value = leise; g.connect(this.welt); g.connect(w); w.connect(this.hall.ein); setTimeout(() => { g.disconnect(); w.disconnect(); }, 1700); this._spiel(g, 'saug', { v: 0.24 + 0.4 * s, tempo: zw(0.95, 1.25) }); if (R() < 0.6) this._spiel(g, n, { v: v * (0.05 + 0.2 * s), tempo: zw(1.1, 1.3) }); }
  schritteOben(x, y, z, n = 5) { if (!this.kann) return; const a = R() * 6.28; let t = 0; for (let i = 0; i < n; i++) { const d = this._da(x + Math.cos(a) * i * 0.8, y, z + Math.sin(a) * i * 0.8, t + 2, 0.5, 2.6, 0.72); this._spiel(d, 'stapf', { t, v: 1.2, tempo: 0.9 }); this._spiel(d, 'dielen', { t: t + 0.02, v: 1.5, tempo: 0.8 }); if (i === n - 1) this._spiel(d, 'dielen', { t: t + 0.34, v: 0.9, tempo: 0.72 }); t += zw(0.6, 0.78) * (i === n - 2 ? 1.5 : 1); } }

  // ─────────────────────────────────────────────────────────────────── Stein, Holz, Haus ──

  tropfen(x, y, z) { this._an('tropfen', x, y, z, { l: 1.2, hall: 1, v: zw(0.5, 1), tempo: zw(0.8, 1.25) }); }
  klopfen(x, y, z, n = 3) { if (!this.kann) return; const d = this._da(x, y, z, 1.2 + n * 0.9, 1, 3.2); let t = 0; for (let i = 0; i < n; i++) { this._spiel(d, 'klopf', { t, v: 0.74 - 0.07 * i + 0.12 * R(), tempo: 0.94 }); t += 0.42 + (i === n - 2 ? 0.38 : 0.05 * R()); } }
  steine(x, y, z) { this._an('steine', x, y, z, { hall: 0.95, nah: 2.4 }); }
  holz(x, y, z) { this._an('holz', x, y, z, { hall: 0.8, nah: 2.4, v: 1.1 }); }
  kratzen(x, y, z) { if (!this.kann) return; const d = this._da(x, y, z, 3, 0.7, 1.8); for (let i = 0; i < 3; i++) this._spiel(d, 'schleifen', { t: i * zw(0.26, 0.4), v: 0.55, tempo: zw(2.1, 2.9) }); if (R() < 0.5) this._spiel(d, 'krabbeln', { t: 0.9, v: 0.5 }); }
  schleifen(x, y, z, v = 1) { this._an('schleifen', x, y, z, { l: 2, v: 1.25 * v, tempo: zw(0.86, 1.06) }); }
  /** Eine Tür in alten Angeln; schnell: Sie fällt ins Schloss */
  tuer(x, y, z, schnell = false) { this._an(schnell ? 'zu' : 'tuer', x, y + 1.1, z, { l: 4, hall: 0.9, nah: schnell ? 2.6 : 2, hinter: 0, tempo: zw(0.92, 1.1) }); }
  knall(x, y, z) { this._an('knall', x, y + 1, z, { hall: 1, nah: 3.2, hinter: 0 }); }
  scheibe(x, y, z) { this._an('scheibe', x, y, z, { hall: 0.6, nah: 2.2, hinter: 0 }); }
  rahmen(x, y, z) { this._an('rahmen', x, y, z, { hall: 0.8, nah: 2.2, hinter: 0 }); }
  lampe(x, y, z) { const d = this._an('lampe', x, y, z, { l: 2, hall: 0.6 }); if (d && this.kopf && Math.hypot(x - this.kopf[0], z - this.kopf[2]) < 3) this.vorbereiten(3.1); }
  tick(x, y, z, hoch) { if (!this.kann) return; const d = this._da(x, y, z, 0.8, 0.55, 1.4); this._spiel(d, 'tick', { v: 1, wie: (hoch ? 1 : 0) + (R() < 0.5 ? 2 : 0) }); }
  /** Eine Standuhr. n: Schläge */
  gong(x, y, z, n = 1) { if (!this.kann) return; const d = this._da(x, y + 0.6, z, n * 1.95 + 7, 0.9, 2.8); this._spiel(d, 'tick', { v: 1.4, tempo: 0.7 }); for (let i = 0; i < n; i++) this._spiel(d, 'gong', { t: 0.5 + i * 1.95, v: 1 }); }
  /** Ein verstimmtes Klavier, allein in einem Zimmer: Der Diskant steht zu tief, und das Pedal ist getreten. L: Halbtöne über A, null: Pause */
  klavier(x, y, z, L, schritt = 0.52) {
    if (!this.kann) return; const M = [...new Set(L.filter((n) => n !== null))].map((n) => 45 + n), schief = (m) => 0.32 * Math.sin(m * 2.4) - 0.012 * (m - 45); Promise.all(M.map((m) => this.bank.ton('klavier', m))).then(() => { if (!this.kann) return; const c = this.c, d = this._da(x, y + 0.9, z, L.length * schritt + 7, 0.95, 2.4); L.forEach((n, i) => { if (n === null) return; const G = this.bank.da('klavier', 45 + n); if (!G) return; const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + 0.05 + i * schritt + 0.05 * R(), l = Math.min(5, schritt * 5); s.buffer = G.b; s.playbackRate.value = (440 * 2 ** ((45 + n + schief(45 + n) - 69) / 12)) / G.f; g.gain.setValueAtTime(zw(0.85, 1.35) * G.v, t); g.gain.setTargetAtTime(0, t + l, 0.3); s.connect(g); g.connect(d); s.start(t, G.von); s.stop(t + l + 1.4); s.onended = () => { s.disconnect(); g.disconnect(); }; }); }).catch(() => {});
  }
  /** Rohre klopfen, nebenan rückt jemand Möbel, Metall ächzt, tief unten rumpelt es */
  rohr(x, y, z, v = 1) { this._an('rohr', x, y, z, { l: 3.4, hall: 0.8, nah: 2.4, v }); }
  moebel(x, y, z, v = 1) { this._an('moebel', x, y, z, { l: 3, hall: 0.6, nah: 2.8, hinter: 0.75, v: 1.6 * v }); }
  aechzen(x, y, z, v = 1) { this._an('aechzen', x, y, z, { l: 4.6, hall: 1, nah: 3.2, v: 0.9 * v }); }
  /** Schlösser: Rütteln an einer verschlossenen Tür, ein kleiner Schlüssel, aufschließen; am Tresor ein Rasten und die schwere Tür */
  riegel(x, y, z) { this._an('riegel', x, y, z, { l: 2, hall: 0.8, nah: 2.4, hinter: 0, tempo: zw(0.95, 1.05) }); }
  schluessel(x, y, z) { this._an('schluessel', x, y, z, { l: 1.2, hall: 0.45, nah: 1.6, hinter: 0, tempo: zw(0.94, 1.06) }); }
  schloss(x, y, z) { this._an('schloss', x, y, z, { l: 2.2, hall: 0.75, nah: 2.2, hinter: 0, tempo: zw(0.96, 1.04) }); }
  tresorrad(x, y, z) { if (!this.kann) return; const t = this.c.currentTime; if (t - (this._tr || 0) < 0.03) return; this._tr = t; this._an('tresorrad', x, y, z, { l: 0.3, hall: 0.4, nah: 1.6, hinter: 0, tempo: zw(0.97, 1.03) }); }
  tresortuer(x, y, z) { this._an('tresortuer', x, y, z, { l: 4.2, hall: 0.9, nah: 2.8, hinter: 0 }); }
  /** Ein Blitz, eine Entladung (mit Lichtblitzen rufen) */
  funke(x, y, z, v = 1) { this._an('funke', x, y, z, { l: 1.6, hall: 0.9, nah: 3, hinter: 0, v }); }
  beben() { if (!this.kann || !this.kopf) return; const a = R() * 6.28; this._an('beben', this.kopf[0] + Math.cos(a) * 22, this.kopf[1] - 4, this.kopf[2] + Math.sin(a) * 22, { l: 6, hall: 0.8, nah: 14, hinter: 0, v: 0.9 }); }

  // ────────────────────────────────────────────────────────────────────────────── Kehlen ──

  atem(x, y, z, laut = 1) { this._an('atem', x, y, z, { l: 4.5, hall: 0.3, nah: 1.1, v: 0.95 * laut, tempo: zw(0.86, 1.04) }); }
  /** Ein Atemzug genau hinter dem Kopf, eine Handbreit entfernt. b: Blickrichtung */
  nacken(b = 0) { if (!this.kann || !this.kopf) return; const [x, y, z] = this.kopf, w = b + Math.PI + zw(-0.35, 0.35); this._an('atem', x + Math.sin(w) * 0.32, y + 1.42, z - Math.cos(w) * 0.32, { l: 4.5, hall: 0.06, nah: 0.45, hinter: 0, v: 0.75, tempo: 0.94 }); }
  klicken(x, y, z) { this._an(R() < 0.6 ? 'klicken' : 'knarz', x, y, z, { hall: 0.7, nah: 1.9, v: 1.05 }); }
  krabbeln(x, y, z, v) { this._an('krabbeln', x, y, z, { l: 1, hall: 0.35, nah: 0.9, v: 0.5 + 0.6 * v }); }
  /** Es hat einen gesehen. Unter dem Schrei stöhnt der Bogen auf dem Kontrabass */
  schrei(x, y, z) { if (!this.kann) return; const d = this._da(x, y, z, 4, 1, 4.2, 0); this._spiel(d, 'schrei', { v: 0.9, tempo: zw(0.86, 1.06) }); this._spiel(d, 'knarz', { v: 1.6, tempo: zw(1.1, 1.4), wie: R() < 0.5 ? 0 : 2 }); }
  /** Geflüster ohne Worte, fernes Weinen, ein gesummtes Lied */
  fluester(x, y, z, v = 1) { this._an('fluestern', x, y, z, { l: 4, hall: 0.35, nah: 0.9, v }); }
  weinen(x, y, z, v = 1) { this._an('weinen', x, y, z, { l: 7, hall: 1, nah: 2.4, v, tempo: zw(0.92, 1.05) }); }
  summen(x, y, z, v = 1) { this._an('summen', x, y, z, { l: 9, hall: 1, nah: 2.4, v, tempo: zw(0.9, 1.02) }); }
  /** Etwas streicht dicht am Kopf vorbei: von hinten links nach vorn rechts oder umgekehrt */
  vorbei(P, b) { const d = this._an('vorbei', P.x, P.y + 1.3, P.z, { l: 2.4, hall: 0.2, nah: 0.7, hinter: 0, v: 1.1 }), p = d?.pan, t = this.c?.currentTime, s = R() < 0.5 ? 1 : -1; if (!p?.positionX) return; const w = (k) => [P.x + Math.sin(b + 2.6 * s * (1 - k) + 0.7 * s * k) * 0.8, P.z - Math.cos(b + 2.6 * s * (1 - k) + 0.7 * s * k) * 0.8]; for (let i = 0; i <= 10; i++) { const [x, z] = w(i / 10); p.positionX.linearRampToValueAtTime(x, t + 0.12 * i + 0.02); p.positionZ.linearRampToValueAtTime(z, t + 0.12 * i + 0.02); } }

  // ──────────────────────────────────────────────────────────────────────────── Schreck ──

  /** Etwas holt Luft: Die Saiten fallen weg, für sek Sekunden steht alles still. Vor einem geplanten Schreck rufen. sog: ob man es hört */
  vorbereiten(sek = 2.5, sog = sek > 2) { if (!this.kann) return; const t = this.c.currentTime, b = this.bett.gain; this.stillBis = Math.max(this.stillBis, this.t + sek); this.musik.still(sek + 0.8); b.cancelScheduledValues(t); b.setTargetAtTime(0.03, t, Math.min(0.7, sek * 0.22)); b.setTargetAtTime(1, t + sek + 1.2, 1.6); this.vor_ = this.t; if (sog && !this.musik.sog(sek, this.innen, 0.4)) this._spiel(this.innen, 'sog', { t: sek - 1.35, v: 0.5 }); }
  /** Der Schlag. v: 0.3 ein Zucken … 1 alles. Alles andere duckt sich darunter weg und kommt erst nach und nach zurück */
  schlag(v = 1) {
    if (!this.kann) return; const c = this.c, t = c.currentTime, b = this.bett.gain, w = this.welt.gain, vor = this.vor_ && this.t - this.vor_ < 5 ? 0.012 : 0.075; v = klemm(v, 0.1, 1.1); b.cancelScheduledValues(t); b.setTargetAtTime(0, t, 0.012); b.setTargetAtTime(1, t + 1.6 + 1.6 * v, 1.5); w.cancelScheduledValues(t); w.setTargetAtTime(0.12, t, 0.014); w.setTargetAtTime(1, t + 0.5 + 0.7 * v, 0.7); this.stillBis = this.t + 1.5 + v; this.musik.still(1.8 + v);
    const g = c.createGain(), h = c.createGain(); g.connect(this.out); h.gain.value = 0.5; g.connect(h); h.connect(this.hall.ein); if (!this.musik.stoss(v, g, vor)) this._spiel(g, 'schlag', { t: vor, v: 0.38 + 0.72 * v, tempo: zw(0.94, 1.05) }); const weg = () => { if (!this.wege.delete(weg)) return; g.disconnect(); h.disconnect(); }; this.wege.add(weg); setTimeout(weg, 12000); this.taub = Math.max(this.taub, v > 0.6 ? v : v * 0.35); this.vor_ = 0; this.schreck = 1;
  }
  /** Gefasst: ein letzter Schlag, und alles rutscht in die Tiefe */
  schluss() { if (!this.kann) return; const t = this.c.currentTime; for (const x of [this.bett.gain, this.welt.gain]) { x.cancelScheduledValues(t); x.setTargetAtTime(0, t, 0.05); x.setTargetAtTime(1, t + 3.4, 1.6); } this.stillBis = this.t + 5; this.musik.still(6); this.musik.stoss(1, this.out); this._spiel(this.out, 'schluss', { v: 0.7 }); this.taub = 1; }

  // ──────────────────────────────────────────────────────────────────────── Dauerndes ──

  /** Etwas klingt an einem Ort, solange es jedes Bild genannt wird. art: 'kamin' oder 'zug'. id: eigener Name, v: Stärke */
  dauer(id, art, x, y, z, v = 1) { if (!this.kann) return; let q = this.D.get(id); if (!q) { const b = this.bank.geraeuschDa(art); if (!b) { this.bank.geraeusch(art).catch(() => {}); return; } if (this.D.size > 3) return; const s = this.c.createBufferSource(), g = this.c.createGain(), p = this.c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.5; p.rolloffFactor = 1.4; s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(p); p.connect(this.bett); if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); s.start(0, R() * b.duration * 0.9); q = { s, g, p }; this.D.set(id, q); } q.t = this.t; q.g.gain.setTargetAtTime(v, this.c.currentTime, 0.6); }
  /** Der Förderkorb, solange er jedes Bild genannt wird. v: Geschwindigkeit 0…1. Oben brummt der Motor, neben einem rollt und rasselt es, über einem knarrt das Seil */
  korb(x, y, z, v = 1) {
    if (!this.kann) return; const c = this.c, t = c.currentTime; let K = this.K; if (!K) { const N = ['korbmotor', 'korbroll', 'korbseil'], P = N.map((n) => this.bank.geraeuschDa(n)); if (P.some((b) => !b)) { this.bereite(N.concat(this._kb ? [] : ['ruck', 'gitter'])); this._kb = true; return; } K = this.K = { v: -1, Q: P.map((b, i) => { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createPanner(), w = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = [520, 9000, 5200][i]; p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = [9, 1.8, 2.4][i]; w.gain.value = [0.7, 0.3, 0.6][i]; s.connect(f); f.connect(g); g.connect(p); p.connect(this.welt); g.connect(w); w.connect(this.hall.ein); s.start(0, R() * b.duration * 0.9); return { s, g, f, p, w }; }) }; }
    K.t = this.t; K.Q.forEach(({ p }, i) => { const o = [x + 1, y + [26, 0.6, 5][i], z]; if (p.positionX) { p.positionX.setTargetAtTime(o[0], t, 0.03); p.positionY.setTargetAtTime(o[1], t, 0.03); p.positionZ.setTargetAtTime(o[2], t, 0.03); } else p.setPosition(...o); }); v = klemm(Number(v) || 0, 0, 1); if (Math.abs(v - K.v) < 0.01) return; K.v = v; const L = [1.5 * v ** 0.6, 1.1 * v ** 1.2, 0.75 - 0.35 * v], S = [0.72 + 0.32 * v, 0.5 + 0.55 * v, 0.85 + 0.2 * v]; K.Q.forEach(({ s, g }, i) => { g.gain.setTargetAtTime(L[i], t, 0.12); s.playbackRate.setTargetAtTime(S[i], t, 0.12); });
  }
  _korbWeg(zeit = 0.4) { const K = this.K; if (!K) return; this.K = null; const t = this.c.currentTime; for (const q of K.Q) q.g.gain.setTargetAtTime(0, t, zeit / 3); setTimeout(() => { for (const q of K.Q) { try { q.s.stop(); } catch { /* schon still */ } for (const x of [q.s, q.g, q.f, q.p, q.w]) x.disconnect(); } }, zeit * 2000 + 200); }
  /** Der Korb bleibt mit einem harten Schlag stehen; die Ketten schlagen nach, dann ist es still */
  ruck(x, y, z) { if (!this.kann) return; this._korbWeg(0.05); this._an('ruck', x, y, z, { l: 4, hall: 1, nah: 3.6, hinter: 0 }); this.vorbereiten(2.6, false); }
  /** Das Scherengitter: auf = false fährt zu, true fährt auf */
  gitter(x, y, z, auf = false) { if (!this.kann) return; const w = (auf ? 1 : 0) + (R() < 0.5 ? 2 : 0), B = this.bank, k = B.geraeuschDa('gitter', w) ? w : (w + 2) % 4, los = (i) => this._an('gitter', x, y, z, { l: 3, hall: 0.7, nah: 2.6, hinter: 0, wie: i, tempo: zw(0.94, 1.03) }); if (B.geraeuschDa('gitter', k)) { los(k); return; } const t0 = this.c.currentTime; B.geraeusch('gitter', w).then(() => this.an && this.c.currentTime - t0 < 1 && los(w), () => {}); }
  /** Rechnet Klänge vor, damit sie beim ersten Mal da sind. L: Namen */
  bereite(L) { for (const n of L) for (let v = 0; v < GERAEUSCHE[n].v; v++) this.bank.geraeusch(n, v).catch(() => {}); }
  _dauerWeg(alle = false) { for (const [id, q] of this.D) if (alle || this.t - q.t > 0.6) { this.D.delete(id); q.g.gain.setTargetAtTime(0, this.c.currentTime, 0.35); setTimeout(() => { try { q.s.stop(); } catch { /* schon still */ } for (const x of [q.s, q.g, q.p]) x.disconnect(); }, 2200); } }
  /** Das eine Lied der sicheren Zimmer: Es fängt an, wenn man eine Weile da ist, und kommt nach langer Pause in anderer Gestalt wieder */
  _zuflucht(dt, ruhe) {
    this.sicher = klemm(this.sicher + dt * (ruhe ? 0.5 : -0.8), 0, 1); if (!ruhe) { if (this.lied && !this.lied.geht) this.lied.halt(3); if (this.lied?.zu) this.lied = null; this.liedT = Math.min(this.liedT ?? 3, 3); return; } if (this.lied?.zu) { this.lied = null; this.liedT = zw(35, 70); } if (this.lied || this.stGe || (this.liedT = (this.liedT ?? 3) - dt) > 0 || this._liedLaedt) return; this._liedLaedt = true; this._stueck('ruhe').then((s) => { this._liedLaedt = false; if (!this.an || this.lied || this.sicher < 0.5) return; if (s) this.lied = new Ablauf(this.c, this.innen, s.g, { bank: this.bank, leise: 0.62 * (this.musikV ?? 1), ein: 1.5 }); }).catch(() => { this._liedLaedt = false; this.liedT = 60; });
  }
  /** Ein Stück dieser Art: vom Komponisten, sonst aus der mitgelieferten Sammlung */
  async _stueck(ge) { const s = this.kom?.waehle?.(ge); if (s) return s; const { START } = await import('../musik/musik_start.js'), L = START.filter((q) => q.g.ge === ge); this._ln = (this._ln ?? Math.floor(R() * 99)) + 1; return L.length ? L[this._ln % L.length] : null; }
  /** Musik zu etwas Besonderem, einer Fahrt oder einem Spiel: ge ist die Art (musik/stile.js), null beendet sie. Ist ein Stück aus, folgt nach kurzer Stille das nächste */
  stueck(ge, v = 0.5) { if (ge === (this.stGe ?? null)) { if (ge) { this.stV = v; this.stQ?.laut?.(v * (this.musikV ?? 1)); } return; } this.stGe = ge; this.stV = v; this.stT = 0; this.stQ?.halt?.(ge ? 1 : 2.5); this.stQ = null; if (ge) { this.lied?.halt?.(1.5); this._stueckLos(); } }
  _stueckLos() { const ge = this.stGe; if (!ge || !this.an || this._stL) return; this._stL = true; this._stueck(ge).then((s) => { this._stL = false; if (!this.an || this.stQ) return; if (this.stGe !== ge) { this._stueckLos(); return; } if (s) this.stQ = new Ablauf(this.c, this.innen, s.g, { bank: this.bank, leise: this.stV * (this.musikV ?? 1), ein: 1 }); }).catch(() => { this._stL = false; this.stT = 20; }); }
  /**
   * Hier unten kann man sich auch etwas wünschen (sound.js: wunsch). Unheimliches lässt die Spannung steigen, Stille nimmt die Musik heraus, alles andere spielt ein Stück
   * @returns {Promise<{ genre: string, dauer: number }|null>}
   */
  async wunsch({ stimmung = 'ruhig', dauer = 0 } = {}) {
    dauer = klemm(Number(dauer) || 0, 0, 3600); this.wunschBis = 0; if (this.gewuenscht) { this.gewuenscht = false; this.stueck(null); } this.dazu = 0; this.ohneBis = 0; if (stimmung === 'still') { this.ohneBis = this.t + (dauer || 90); return null; } if (stimmung === 'grusel') { this.dazu = 0.42; this.wunschBis = this.t + (dauer || 75); return { genre: 'unterwelt', dauer: dauer || 75 }; } const G = STIMMUNGEN[stimmung]; if (!G) return null; const ge = G[Math.floor(R() * G.length)]; this.gewuenscht = true; this.wunschBis = this.t + (dauer || 100); this.stueck(ge, 0.62); return { genre: ge, dauer: dauer || 100 };
  }
  /** Lautstärke der Musik 0…1, getrennt von den Geräuschen */
  musikLaut(v) { this.musikV = klemm(v, 0, 1); this.lied?.laut?.(0.62 * this.musikV); this.stQ?.laut?.((this.stV ?? 0.5) * this.musikV); }

  /**
   * @param {number} dt @param {object} S { angst 0…1, jagt 0…1, weite 0 Stollen … 1 Halle, x, y, z, frei(): Ort für ein Geräusch oder null; dazu, wenn bekannt: ruhe: sicheres Zimmer, haus: im Haus, b: Blickrichtung }
   */
  update(dt, S) {
    this.t += dt; if (!this.kann) return; if (this.wunschBis && this.t > this.wunschBis) { this.wunschBis = 0; this.dazu = 0; if (this.gewuenscht) { this.gewuenscht = false; this.stueck(null); } } const c = this.c, t = c.currentTime, a = Math.max(S.angst, this.dazu ? klemm(S.angst + this.dazu, 0, 0.78) : 0), j = S.jagt || 0, still = this.t < this.stillBis; this.s.kopfOrt = [S.x, S.z]; this.kopf = [S.x, S.y, S.z]; if (this._raumT === undefined || this.t - this._raumT > 2) this.hall.setz(S.weite > 0.35 ? 'hoehle' : S.weite < 0.02 ? 'gang' : 'stollen', 0.8 + 0.8 * S.weite); if (this.stGe && (!this.stQ || this.stQ.zu) && (this.stT = (this.stT || 0) - dt) < 0) { this.stQ = null; this.stT = 6; this._stueckLos(); } this.hall.schau(); this._dauerWeg(); if (this.K && this.t - this.K.t > 0.6) this._korbWeg(); this._zuflucht(dt, !!S.ruhe && !j);
    const mv = (this.musikV ?? 1) * (1 - this.sicher) * (this.t < (this.ohneBis || 0) && !j ? 0 : 1) * (this.stQ && !this.stQ.zu ? 0.25 : 1); this.musik.update(dt, still ? Math.min(a, 0.1) : a, j, mv); if ((this._g = (this._g || 0) - dt) < 0) { this._g = 0.2; this.luft.gain.setTargetAtTime((S.haus ? 0.15 : 0.23) + 0.35 * S.weite + 0.12 * Math.sin(this.t * 0.21) + 0.2 * a, t, 1.5); this.luftF.frequency.setTargetAtTime(500 + 900 * S.weite + 500 * a, t, 1);
      // Nach dem Schreck und bei großer Angst: Watte in den Ohren, ein Sausen, das eigene Herz
      this.taub = Math.max(0, this.taub - 0.2 * 0.2, a > 0.9 ? Math.min(0.45, this.taub + 0.02) : 0); const q = this.taub ** 1.2; this.watte.frequency.setTargetAtTime(19000 * (1 - q) ** 2.6 + 900 * q, t, q > 0.5 ? 0.16 : 0.6); this.pfeif.gain.setTargetAtTime(1.5 * Math.max(0, q - 0.12), t, q > 0.5 ? 0.5 : 1.2); }
    if ((this.tropfT -= dt) < 0) { this.tropfT = zw(1.2, 6) * (S.haus ? 4 : 1); const p = !S.ruhe && S.frei?.(); if (p) this.tropfen(...p); }
    // Ein Ort, der lebt: ab und zu rührt sich weit weg etwas, ganz leise, und es hat nie etwas zu bedeuten
    if ((this.kleinT -= dt) < 0) { this.kleinT = zw(16, 44) * (a > 0.6 ? 1.8 : 1); const p = !still && !j && S.frei?.(); if (p) { const w = R(), [x, y, z] = p, fx = S.x + (x - S.x) * 1.8, fz = S.z + (z - S.z) * 1.8; if (S.haus) { if (w < 0.3) this.rohr(fx, y + 1, fz); else if (w < 0.55) this.moebel(fx, y + 3.4, fz); else if (w < 0.85) this._an('dielen', fx, y, fz, { hinter: 0.6, v: 1.4, tempo: 0.8 }); else this.holz(fx, y + 2.6, fz); } else if (w < 0.34) this.beben(); else if (w < 0.72) this._an('steine', fx, y + 1, fz, { v: 0.45, nah: 2 }); else if (w < 0.9) this.holz(fx, y + 2, fz); else this.aechzen(fx, y + 1, fz); } }
    this.schreck = Math.max(0, (this.schreck || 0) - dt * 0.09); const h = Math.max(0, (a - 0.42) / 0.58, this.schreck * 0.9); if (h > 0.02 && (this.herzT -= dt) < 0) { this.herzT = 60 / (62 + 78 * h); const v = (0.08 + 0.36 * h) * (still ? 0.36 : 1); this._spiel(this.innen, 'herz', { v, wie: 0 }); this._spiel(this.innen, 'herz', { t: 0.27 - 0.09 * h, v: v * 0.62, wie: 1 }); }
  }
  dispose() {
    if (!this.an) return; if (this.s.unten === this) this.s.unten = null; const t = this.c.currentTime; this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(0, t, 0.5); this.an = false; this._ab?.(); this._dauerWeg(true); this._korbWeg(); this.stGe = null; this.stQ?.halt?.(1.2); this.lied?.halt?.(1.2); const H = this.geliehen; if (H) { try { H.input.disconnect(); } catch { /* war nie verbunden */ } H.ok = true; H.kind = null; }
    setTimeout(() => { for (const weg of [...this.wege]) weg(); for (const o of this.kreise) { try { o.stop(); } catch { /* schon still */ } o.disconnect(); } this.musik.ende(); this.hall.ende(); for (const x of [this.out, this.watte, this.welt, this.bett, this.innen, this.luft, this.luftF, this.pfeif, ...this.fest]) try { x.disconnect(); } catch { /* schon weg */ } if (this.eigen_) this.bank.ende(); }, 3000);
  }
}
