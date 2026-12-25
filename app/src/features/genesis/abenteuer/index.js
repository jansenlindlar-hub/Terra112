// Abenteuer: Jeder besondere Ort hat eine Geschichte, und jede Geschichte gibt es nur dort.
//
// GENESIS schreibt sie selbst, sobald man in die Nähe kommt (dichter.js): aus einem Anlass, der zum Ort passt, aus Leuten, die wirklich dort wohnen, und aus dem Baukasten
// der Schritte. Bevor man etwas davon sieht, haben drei gerechnete Wanderer sie auf genau diesem Boden durchgespielt.
//
// Nichts drängt sich auf. Über jemandem kreisen zwei kleine Lichter; wer stehen bleibt und zuhört, ist dabei. Wer weggeht, geht weg: Die Geschichte bleibt am Ort und wartet.
// In der Mitte kippt sie, am Ende entscheidet man, und der Ort merkt es sich: Es wächst etwas, ein Licht bleibt an, der Abend dauert dort jetzt länger. Später gibt es eine neue.
//
// Andocken wie der Spielplatz: betritt(place), verlasse(), frame(dt, L, nah), zustand(), lies(j). frame gehört direkt nach platz.frame.

import { getLanguage, t } from '../../../ui/i18n.js';
import { genre } from '../../../evolve/genres.js';
import { Gelaende } from '../../../evolve/orte.js';
import { fuell } from '../spiele/texte.js';
import { glatt, klemm, streu } from '../spiele/bahn.js';
import { ANLAESSE, AUSSAGEN } from './anlaesse.js';
import { bau } from './schritte.js';
import { erfinde, folge, pruefe } from './dichter.js';
import { Wandel, wandelOk } from './wandel.js';
import { ERINNERUNG, dinge, setz } from './worte.js';

const TAU = 6.283185, WESEN = ['mut', 'neugier', 'guete', 'stolz', 'traum'], NAH = 3.6, PAUSE = 5, MERKT = new Set(['tragen', 'begleiten', 'wache']), weit = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), dauer = (s) => 1.5 + s.length * 0.072;

export class Abenteuer {
  constructor({ app, gen, spiel }) {
    Object.assign(this, { app, gen, spiel }); this.S = {}; this.merk = {}; this.saat = null; this.place = null; this.t = 0; this.lauf = null; this.su = null; this.wandel = new Wandel({ engine: app.engine }); this.frueh = new Map(); this.w0 = new Map(); this.Q = []; this.qT = 0;
    if (typeof document !== 'undefined') { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./abenteuer.css', import.meta.url).href; document.head.append(l); const E = (this.el = document.createElement('button')); E.type = 'button'; E.className = 'ab-faden'; E.append(document.createElement('b'), document.createElement('i')); E.addEventListener('click', () => this._karteFaden()); (spiel.el || document.body).append(E); }
  }

  // ──────────────────────────────────────────────────────────────── Merken ──

  /** Was gespeichert wird: je Ort die Geschichte, die dort wartet oder läuft, was geschehen ist und was geblieben ist */
  zustand() { return { v: 1, saat: this.saat, merk: this.merk, O: Object.fromEntries(Object.entries(this.S).filter(([, s]) => s.g || s.h.length).map(([k, s]) => [k, { n: s.n, t: Math.round(s.t * 10) / 10, i: s.i, l: s.l ? 1 : 0, g: s.g || undefined, W: s.W, h: s.h }])) }; }
  lies(j) {
    this._halt(); this.S = {}; this.merk = {}; this.saat = null; this.wandel.alles(); this.frueh.clear(); if (!j || j.v !== 1) return this; const n = (x, a, b) => Math.min(b, Math.max(a, Number(x) || 0)); this.saat = Number.isInteger(j.saat) ? j.saat >>> 0 : null; for (const k of ['zeichen']) if (j.merk?.[k]) this.merk[k] = 1;
    for (const [k, s] of Object.entries(j.O && typeof j.O === 'object' ? j.O : {}).slice(0, 200)) { if (!/^[\w-]{1,24}$/.test(k) || !s || typeof s !== 'object') continue; const g = pruefe(s.g); this.S[k] = { n: n(s.n, 0, 999) | 0, t: n(s.t, 0, 1e9), i: g ? n(s.i, 0, g.S.length) | 0 : 0, l: !!(g && s.l), g, W: (Array.isArray(s.W) ? s.W : []).filter(wandelOk).slice(-12), h: (Array.isArray(s.h) ? s.h : []).filter((x) => x && Object.hasOwn(ANLAESSE, x.p)).slice(-12).map((x) => ({ p: x.p, w: x.w ? 1 : 0, a: n(x.a, 0, 1e9) | 0, b: n(x.b, 0, 1e9) | 0, t: n(x.t, 0, 1e9), s: x.s ? 1 : 0 })) }; } if (this.place) this._selbe(this.place); return this;
  }
  _von(o) { return (this.S[o.id] ||= { n: 0, t: 0, i: 0, l: false, g: null, W: [], h: [] }); }

  // ───────────────────────────────────────────────────────── Kommen und Gehen ──

  betritt(place) { this._halt(); this.place = place; place.nachLuft = (S) => this.wandel.nach(S); this._selbe(place); this.w0.clear(); this.frueh.clear(); this.su = null; this.wandel.alles(); }
  /** Eine andere Welt hat andere Orte und andere Leute */
  _selbe(place) { const s = place.snap.seed >>> 0; if (this.saat !== null && this.saat !== s) this.S = {}; this.saat = s; }
  verlasse() { this._halt(); this.su = null; this.wandel.alles(); if (this.place) this.place.nachLuft = null; this.place = null; this._faden(false); }
  get laeuft() { return !!this.lauf; }

  /** Boden und Hindernisse eines Orts: dieselben Regeln für die Welt und für den Probelauf */
  _boden(o) {
    let w = this.w0.get(o.id); if (w && w.da === o.da && w.hz === this.spiel._herz(o)) return w; const O = this.place.orte, see = (this.place.snap.land?.sea ?? -1e9) + 0.5, H = this.spiel._herz(o), h = (x, z) => O.hoehe(x, z), schiebe = (x, z) => { const p = { x, z }; O.schiebe(p, 0.5, h(x, z)); this.wandel.schiebe(p); return p; };
    const welt = (x, z) => { let p = schiebe(x, z), y = h(p.x, p.z); for (let i = 1; i < 9 && y < see; i++) { p = schiebe(x + (H.x - x) * i * 0.12, z + (H.z - z) * i * 0.12); y = h(p.x, p.z); } return { x: p.x, z: p.z, y }; };
    w = { da: o.da, hz: H, R: Math.min(o.R, 62), mitte: { x: o.x, z: o.z }, h, schiebe, welt, frei: (lx, lz) => welt(...Gelaende.hinaus(o, lx, lz)) }; { const p = welt(...Gelaende.hinaus(o, 0, H.lz + 4.5)); w.herz = p; } this.w0.set(o.id, w); return w;
  }
  /** Wer hier wohnt und gerade da ist */
  _leute(o) { return (this.spiel.leben?.an(o.id) || []).filter((p) => !p.klein && !p.weg && !p.stumm && !p._folgt && (!p._bau || p._bau === 'ab') && !p.heim); }

  // ─────────────────────────────────────────────────────────── Geschichten finden ──

  /** Neben dem Bild her, in kleinen Häppchen: die nächste Geschichte für den nächsten Ort */
  _suche(P) {
    if (this.su) { const bis = performance.now() + 1.7; let r; do r = this.su.it.next(); while (!r.done && performance.now() < bis); if (r.done) { const { o, S, leer } = this.su, g = r.value.g; this.su = null; if (g) { S.g = g; S.i = 0; S.l = false; this.note = r.value; } else this.frueh.set(`n${o.id}`, this.t + 30 * (1 + leer)); } return; }
    if ((this.suT = (this.suT || 0) - 1) > 0) return; this.suT = 40; const O = this.place.orte.alle.filter((o) => o.da && Math.hypot(o.x - P.x, o.z - P.z) < o.R * 1.9).sort((a, b) => weit(a, P) - weit(b, P)); for (const o of O) { const S = this._von(o); if (S.g || (this.frueh.get(`n${o.id}`) || 0) > this.t) continue; if (S.h.length && this.spiel.leben.t - S.t < PAUSE && this._seither(S) < 2) continue; const L = this._leute(o).map((p) => ({ i: p.i, k: p.k, freunde: this.spiel.leben.freunde(p).map((q) => q.i), gegner: this.spiel.leben.gegner?.(p).map((q) => q.i) || [] })); if (!L.length) continue;
      const war = [], andere = []; for (const s of Object.values(this.S)) { for (const x of s.h) war.push(x.p); if (s.g) { war.push(s.g.p); andere.push(folge(s.g)); } } const k = `o${o.id}`, p = this.spiel.platz, spiel = p?.S?.get(k)?.da ? k : null, leer = (this.frueh.get(`v${o.id}`) || 0) + 1; this.frueh.set(`v${o.id}`, leer); this.su = { o, S, leer, it: erfinde({ genre: [o.genre.a, o.genre.b].filter(Boolean), leute: L, spiel, war, andere: andere.slice(-6) }, this._boden(o), { saat: `${this.saat}/${o.id}/${S.n}/${leer}`, versuche: 12 }) }; return; }
  }
  _seither(S) { return Object.values(this.S).reduce((n, s) => n + s.h.filter((x) => x.t > S.t).length, 0); }

  // ───────────────────────────────────────────────────────────── Jedes Bild ──

  frame(dt, L, nah) {
    const { spiel, place } = this, B = spiel.leben; if (!place || !place.orte || !B) return; this.t += dt; const P = this.app.player.pos, O = place.orte, wo = O.wo(P.x, P.z), spielt = !!spiel.platz?.laeuft; if (!spielt) this.redezeit(dt);
    for (const o of O.alle) { const S = this.S[o.id]; if (!S?.W.length) continue; if (!o.da || Math.hypot(o.x - P.x, o.z - P.z) > o.R * 2.8) { if (this.wandel.O.has(o.id)) this.wandel.weg(o.id); continue; } this.wandel.zeig(o, S.W, { w0: this._boden(o), H: spiel._herz(o), F: (o.f ||= spiel._farbe(o)), g: (o.g ||= genre(o.genre)), dunkel: place.dunkel, dt, P, L, uhr: place.uhr, orte: O }, S.jung || 0); }
    if (!spielt) this.wandel.schiebe(P, 0.3); { const S = wo && this.S[wo.o.id], q = this.lauf?.g.S[this.lauf.i]; this.wandel.himmel(place, S?.W || [], wo ? glatt(0.1, 0.9, wo.k) : 0, dt, !!this.lauf && (q?.nacht || q?.k === 'wache' || !!this.wandel.w) || spielt); } this.wandel.wirkung(spielt ? 0 : dt, P, L);
    if (spielt) { if (this.lauf?.q && this.lauf.g.S[this.lauf.i]?.k === 'spiel') this._schritt(0, P, null, []); this._faden(false); return; } if (this.lauf) this._laufe(dt, P, L, nah); else { this._suche(P); this._zeichen(dt, P, L, nah, wo); } this._faden(!!this.lauf && this.t > this.lauf.ab && this.lauf.phase !== 'ende' && !spiel.redet && !spiel.warte?.length);
  }

  /** Das leise Zeichen: zwei kleine Lichter über jemandem, und einmal, wenn man schon eine Weile da ist, eines, das voranfliegt */
  _zeichen(dt, P, L, nah, wo) {
    const { spiel, place } = this; for (const o of place.orte.alle) {
      const S = this.S[o.id]; if (!S || !o.da || weit(o, P) > o.R * 1.8) continue; const w0 = this._boden(o), d0 = S.h.at(-1); if (d0 && !d0.s) this._danach(o, S, d0, P); if (!S.g) continue; const a = spiel.leben.person(S.g.a); if (!a || a.weg || (S.g.b && !spiel.leben.person(S.g.b))) { S.g = null; continue; } if (a.o !== o.id || a._o !== o.id || !a._p || (a._bau && a._bau !== 'ab') || a._folgt) { if (a.h !== o.id && a.o !== o.id) S.g = null; continue; } if ((this.frueh.get(o.id) || 0) > this.t) continue;
      const q = a._p, y = w0.h(q.x, q.z), hoch = a._h || 1.75, d = weit(q, P), F = (o.f ||= spiel._farbe(o)), tt = this.t; for (const k of [0, 1]) { const w = tt * 1.9 + k * Math.PI, x = q.x + 0.34 * Math.cos(w), z = q.z + 0.34 * Math.sin(w), yy = y + hoch + 0.62 + 0.1 * Math.sin(tt * 1.3 + k * 2); L.punkt(x, yy, z, 0.36, k ? [1, 0.82, 0.5] : F(0.1), 1); L.punkt(x, yy, z, 1.25, k ? [1, 0.66, 0.3] : F(0.1), 0.42); } if (d > 9) L.strahl(q.x, y + hoch + 0.7, q.z, q.x, y + hoch + 11, q.z, 0.05 + d * 0.0012, F(0.1), 0.34 * glatt(9, 22, d) * glatt(170, 90, d), true);
      if (d < 7) { const e = nah.find((n) => n.was === 'spReden' && Math.abs(n.x - q.x) + Math.abs(n.z - q.z) < 0.5), tu = () => this._anfang(o); if (e) { e.was = S.l || S.i ? 'abWeiter' : 'abHoeren'; e.tu = tu; e.r = NAH; } else nah.push({ x: q.x, y: y + 1, z: q.z, r: NAH, was: S.l || S.i ? 'abWeiter' : 'abHoeren', tu }); }
      if (wo?.o !== o || wo.l > 1) { S.da = 0; continue; } S.da = (S.da || 0) + dt; if (!this.merk.zeichen && d < 24 && !spiel.redet && S.da > 4) { this.merk.zeichen = 1; this._leise(fuell('abZeichen', a.n)); }
      const u = S.da - 9; if (u > 0 && u < 26 && d > 8 && !spiel.redet) { const k = glatt(0, 2, u) * glatt(26, 22, u), dx = (q.x - P.x) / d, dz = (q.z - P.z) / d, l = Math.min(d - 2, 4.5 + 2.6 * (0.5 + 0.5 * Math.sin(tt * 0.9))), s = 0.7 * Math.sin(tt * 1.7), x = P.x + dx * l - dz * s, z = P.z + dz * l + dx * s, yy = w0.h(x, z) + 1.5 + 0.3 * Math.sin(tt * 2.3); L.punkt(x, yy, z, 0.3, [1, 0.88, 0.6], k); L.punkt(x, yy, z, 1.1, [1, 0.7, 0.35], 0.4 * k); }
    }
  }
  /** Beim nächsten Besuch sagt jemand, was daraus geworden ist */
  _danach(o, S, x, P) { const a = this.spiel.leben.person(x.a); if (!a || a._o !== o.id || !a._p || weit(a._p, P) > 6.5 || this.t < (S.ab || 0) + 45 || this.spiel.redet || this.spiel.stimme?.redet) return; x.s = 1; const b = this.spiel.leben.person(x.b), A = ANLAESSE[x.p]; this._sag(setz(A.o[x.w].danach, this._V(o, a, b, A)), a); this.spiel.sichere?.(); }

  _V(o, a, b, A) { const B = this.spiel.leben; return { a: B._w(a), b: b ? B._w(b) : undefined, x: o.name, ...dinge(A) }; }

  // ─────────────────────────────────────────────────────────────── Erzählen ──

  /** Reiht Sätze auf, damit nie zwei auf einmal reden. p: wer spricht · null: ein leiser Hinweis · 'ort': der Ort selbst */
  _sag(text, p = null, nach = 0) { if (text) this.Q.push({ text, p, nach }); }
  _leise(text) { this._sag(text, null); }
  redezeit(dt) {
    const { spiel } = this; if ((this.qT -= dt) > 0 || !this.Q.length || spiel.redet || spiel.warte?.length) return; const q = this.Q[0]; if (q.nach > 0) { q.nach -= dt; return; } this.Q.shift(); this.qT = dauer(q.text) + 0.5; if (!q.p) { spiel.erzaehle(q.text, 'leise'); return; } if (q.p === 'ort') { const o = this.lauf?.o || this.zuletzt; spiel.erzaehle(q.text, this.lauf && (o?.g?.k === 1) ? 'tief' : 'rede'); this._stimmeOrt(o, q.text); return; } spiel.erzaehle(`${q.p.n}: ${q.text}`, 'rede'); this._stimme(q.p, q.text);
  }
  _stimme(p, text, mehr = {}) { const { spiel } = this; if (!spiel.stimme?.an) return; try { Promise.resolve(spiel.stimme.sprich(text, spiel._klang(p, mehr), { wo: () => (p._p ? [p._p.x, (p._y || 0) + 1.5, p._p.z] : null), hall: spiel._hall(p), wer: 'abenteuer' })).then((d) => { if (d > 0) this.qT = Math.max(this.qT, 0.4); }, () => {}); } catch { /* dann eben nur gelesen */ } }
  /** An den Wendepunkten spricht der Ort selbst: eine Stimme, die niemandem gehört */
  _stimmeOrt(o, text) { const { spiel } = this; if (!spiel.stimme?.an || !o) return; const n = streu(`stimme/${o.id}`), p = { i: -1, a: n >>> 4, g: n & 1, z: [0.5, 0.5, 0.5, 0.5, 0.5], s: 0, o: o.id }; try { Promise.resolve(spiel.stimme.sprich(text, spiel.stimme.profil(p, getLanguage(), { k: o.g?.k || 0, laune: 'ruhig', tief: 0.12 }), { hall: 0.85, wer: 'abenteuer', v: 0.95 })).catch(() => {}); } catch { /* still */ } }
  _still() { this.Q.length = 0; this.qT = 0; this.spiel.stimme?.halt?.('abenteuer'); }

  /** Jemand fängt an zu erzählen */
  _anfang(o) {
    const { spiel } = this, S = this._von(o), g = S.g, A = g && ANLAESSE[g.p], a = g && spiel.leben.person(g.a), b = g?.b ? spiel.leben.person(g.b) : null; if (!A || !a) return; const V = this._V(o, a, b, A), alt = S.l || S.i > 0, text = alt ? `${t('abStehen')} ${this._satz(A, g, Math.min(S.i, g.S.length - 1), V)}` : setz(A.an, V); this._still(); spiel._blaseZu?.(); this.app.avatars.krake?.gefuehl?.('neugierig', 3); this._stimme(a, alt ? this._satz(A, g, Math.min(S.i, g.S.length - 1), V) : text);
    spiel.karte(a.n, text, [[t(alt ? 'abWeiter' : 'abErzaehl'), () => { spiel._redeZu(); this._los(o, S, g, A, a, b, V); }], [t('abSpaeter'), () => { spiel._redeZu(); this._still(); this.frueh.set(o.id, this.t + 150); }]]); if (spiel.redet) { spiel.redet.wer = a; spiel.redet.p = a._p; }
  }
  _satz(A, g, i, V) { const q = g.S[i]; return setz(A[q.slot][q.f].slice(1), V); }
  _los(o, S, g, A, a, b, V) {
    const { spiel } = this; this._still(); this.lauf = { o, S, g, A, a, b, V, W: null, q: null, i: S.i, phase: 'schritt', t: 0, mem: 0, fig: {}, ges: new Set(), h: 0, ab: this.t + 6.5 }; this.lauf.W = this._welt(this.lauf); S.l = true; this.zuletzt = o; const T = (o.g ||= genre(o.genre)).klang; spiel.titelText(setz(A.t, V), fuell('abVon', a.n)); spiel.K.akkord(110 * 2 ** (T?.[0] || 0), [0, T?.[3]?.[2] ?? 4, 7, 12, 14], 0.08, 6); this.qT = 2.6; this._naechster(S.i); spiel.sichere?.(true);
  }

  /** Die Welt, wie ein Schritt sie sieht */
  _welt(L) {
    const { spiel, place, app } = this, { o, a, b, A, V } = L, w0 = this._boden(o), F = (o.f ||= spiel._farbe(o)), g = (o.g ||= genre(o.genre)), T = g.klang || [0, 0, 0.4, [0, 2, 4, 7, 9]], f0 = 196 * 2 ** T[0] * 2 ** ((streu(o.id) % 5) / 12), skala = T[3], wer = (i) => (i === 'a' ? a : i === 'b' ? b : spiel.leben.person(i)), W = {
      R: w0.R, mitte: w0.mitte, herz: w0.herz, h: w0.h, frei: w0.frei, welt: w0.welt, schiebe: w0.schiebe, farbe: F, nacht: () => place.dunkel, nachtwarten: () => { L.raffen = true; }, uhr: (h) => { spiel.phase = (spiel.phase ?? 0) + h; }, schwer: (k) => { L.last = k; },
      ton: (i, v = 0.14, l = 2) => { const n = Math.round(i), k = ((n % skala.length) + skala.length) % skala.length; spiel.K.ton(f0 * 2 ** ((skala[k] + 12 * Math.floor(n / skala.length)) / 12), v, l, 0.35); },
      figur: (i, x, z, yaw, geht) => { const p = wer(i); if (p) this._stell(L, p, x, z, yaw, geht); }, wo: (i) => { const p = wer(i), q = p?._p; return q && p._o === o.id ? { x: q.x, z: q.z, y: w0.h(q.x, q.z), hoch: p._h || 1.75 } : null; },
      erinnere: () => { const n = L.mem++, z = a.z.indexOf(Math.max(...a.z)), satz = A.m[n] || ERINNERUNG[z][(n + streu(o.id)) % 2]; if (n < 5) this._sag(setz(satz, V), a); }, aussage: (i, n) => { const p = spiel.leben.person(i); if (p) this._sag(setz(this._aussage(p, a, n), V), p); },
      hinweis: (k) => { if ((L.hin || 0) > this.t) return; L.hin = this.t + 2.2; spiel.erzaehle(t(k), 'leise'); this.qT = Math.max(this.qT, 1.6); app.haptic?.(8); }, stand: (k) => spiel.platz?.merk?.platz?.[k]?.mal || 0, spielOrt: (k) => { const s = spiel.platz?.S?.get(k); return s?.da ? { x: s.x, y: s.y, z: s.z } : null; },
    }; return W;
  }
  /** Was jemand über die Sache denkt: Freunde und Gegner von {a} reden anders als alle anderen */
  _aussage(p, a, n) { const B = this.spiel.leben, r = B.zu?.(p, a) || 0, z = p.z.indexOf(Math.max(...p.z)), L = n === 0 && r > 0.45 ? AUSSAGEN.freund : r < -0.3 ? AUSSAGEN.gegner : AUSSAGEN[WESEN[z]], x = L[streu(`${p.i}/${this.lauf?.g.p}`) % L.length]; const G = (this.lauf.ges ||= new Set()); if (!G.has(x)) { G.add(x); return x; } const M = Object.values(AUSSAGEN).slice(0, 5).flat().filter((y) => !G.has(y)), y = M[streu(`${p.i}/${n}`) % M.length] || x; G.add(y); return y; }
  /** Jemanden selbst führen: Für diese Zeit steht er nicht an seinem Platz, sondern hier */
  _stell(L, p, x, z, yaw, geht) { const K = this.spiel._mk; p._bau = 'ab'; p._o = L.o.id; p._p = Object.assign(p._p || { w: 0 }, { x, z, bx: x, bz: z, zx: x, zz: z, yaw }); if (K?.length) { const k = K[p.a % K.length], y = this._boden(L.o).h(x, z); p._y = y; p._h = k.height; this.spiel.gaeste.push({ k, x, y: y + (geht ? 0.05 * Math.abs(Math.sin(this.t * 7 + p.i)) : 0), z, yaw, s: 1 }); } L.fig[p.i] = { p, t: this.t }; }
  _lass(L) { for (const { p } of Object.values(L.fig)) if (p._bau === 'ab') p._bau = null; L.fig = {}; }

  // ─────────────────────────────────────────────────────────────── Der Ablauf ──

  _naechster(i) {
    const L = this.lauf, { g, S, A, V } = L; L.i = S.i = i; L.q = null; L.t = 0; L.warte = 0; if (i === g.w && !L.gekippt) { L.gekippt = true; L.phase = 'wende'; return; } if (i >= g.S.length) { L.phase = 'wahl'; this._sag(t('abHerz'), null, 0.6); return; }
    const q = g.S[i]; L.phase = 'schritt'; if (i && L.mem < A.m.length && !g.S.slice(i).some((x) => MERKT.has(x.k))) L.W.erinnere(L.mem); try { L.q = bau(L.W, q); } catch (e) { console.warn('Abenteuer:', q.k, e); this._naechster(i + 1); return; } this._sag(this._satz(A, g, i, V), L.a); if (q.nacht) this._leise(t('abT_nacht')); this._leise(fuell(`abT_${q.k}`, q.k === 'begleiten' ? (q.wen === 'b' && L.b ? L.b : L.a).n : '')); this.spiel.sichere?.(true);
  }
  _laufe(dt, P, Lx, nah) {
    const L = this.lauf, { spiel, place } = this, { o } = L; if (!o.da || weit(o, P) > o.R * 1.5 + 70) { this._halt(t('abRuht')); return; } const halt = spiel.redet || spiel.warte?.length, d = halt ? 0 : dt; L.echt = dt; L.t += d; L.a.o = o.id; L.a.heim = 0; if (L.b) { L.b.o = o.id; L.b.heim = 0; }
    if (L.raffen) { if (place.dunkel > 0.8) L.raffen = false; else spiel.phase = (spiel.phase ?? 0) + dt * 2.1; } if (L.last > 0.02) { const v = this.app.player.vel, s = Math.hypot(v.x, v.z), m = 6 * (1 - 0.6 * L.last); if (s > m) { v.x *= m / s; v.z *= m / s; } if (this.app.player.mode === 'glide') v.y = Math.min(v.y, 1.5 - 7 * L.last); }
    if (L.phase === 'schritt') { if (L.warte > 0) { if ((L.warte -= d) <= 0) this._naechster(L.i + 1); } else if (L.q) this._schritt(d, P, Lx, nah); } else if (L.phase === 'wende') this._wende(d); else if (L.phase === 'wahl') this._wahl(d, P, Lx, nah); else if (L.phase === 'ende') this._ende(d, P);
  }
  /** Was der Schritt gerade anbietet, hat Vorrang vor allem anderen in der Nähe: Sonst stünde jemand neben dem Stein, und der Knopf hieße „Ansprechen“ */
  _schritt(dt, P, Lx, nah) {
    const L = this.lauf, pl = this.app.player, k = this.app.avatars?.krake?.tarnung || 0, da = [], A = { x: P.x, y: P.y, z: P.z, tempo: pl.speed || 0, tarnung: k }; if (dt > 0 || !Lx) L.q.update(dt, A, Lx, da); else L.q.update(0, A, Lx, null); { const d = da.filter((x) => weit(x, P) < x.r).sort((x, y) => weit(x, P) - weit(y, P))[0]; if (d) { nah.length = 0; nah.push({ ...d, x: P.x, y: P.y + 1, z: P.z }); } } if (!Lx) { if (L.q.fertig) { L.q.ende(); L.q = null; L.warte = 1; } return; }
    const Z = L.q.ziel(A), B = L.q.schau(A); if (B) this._schau(dt, P, B); if (Z && !this.Q.length) this._weg(dt, P, Z, Lx); if (L.q.fertig) { L.q.ende(); L.last = 0; this._lass(L); const F = L.o.f; this.place.orte.licht(P.x, P.z, 26, F(0.3).map((x) => x * 1.3), 1.3, 22); this.app.haptic?.(14); this.app.avatars.krake?.gefuehl?.('froh', 2.5); L.q = null; L.warte = this.Q.length || this.qT > 1 ? 2.6 : 1.4; }
  }
  /** Wer stillsteht und die Kamera in Ruhe lässt, sieht, worum es geht: Der Blick rückt so weit zur Seite, dass die eigene Figur nichts verdeckt */
  _schau(dt, P, B, eile = 1) { const r = this.app.rig, d = weit(P, B), pl = this.app.player; if (d < 2 || d > 30) return; this.app.avatars.krake?.blick?.(B.x, B.y, B.z); if (!r || pl.firstPerson || (pl.speed || 0) > 0.6 || (r._idle ?? 1) < 1) return; const w = Math.atan2(B.x - P.x, P.z - B.z), ab = 0.18 + 0.3 * glatt(22, 5, d), z = w + (Math.sin(w - r.bearing) > 0 ? -ab : ab); r.bearing += Math.atan2(Math.sin(z - r.bearing), Math.cos(z - r.bearing)) * Math.min(1, dt * 1.3 * eile); }
  /** Ein paar Funken zeigen, wo es weitergeht – aber erst, wenn es weit ist */
  _weg(dt, P, Z, Lx) { const d = weit(P, Z), L = this.lauf; L.h += ((d > 13 ? 1 : 0) - L.h) * Math.min(1, dt * 1.4); if (L.h < 0.03) return; const dx = (Z.x - P.x) / d, dz = (Z.z - P.z) / d, w0 = this._boden(L.o), F = L.o.f; for (let i = 0; i < 6; i++) { const u = (this.t * 0.24 + i / 6) % 1, l = 2.4 + u * Math.min(11, d - 3), s = 0.55 * Math.sin(this.t * 1.4 + i * 1.1), x = P.x + dx * l - dz * s, z = P.z + dz * l + dx * s; Lx.punkt(x, Math.max(w0.h(x, z) + 0.5, P.y - 0.4) + 0.75 * Math.sin(u * Math.PI), z, 0.42, F(0.3), 0.75 * L.h * Math.sin(u * Math.PI)); } }

  /** Der Wendepunkt: Erst wird es still, dann stimmt etwas nicht mehr, dann sagt es jemand */
  _wende(dt) { const L = this.lauf, { o, A, V } = L; if (!L.wt) { if (this.Q.length || this.qT > 0) return; L.wt = 1e-3; this.wandel.wirke(A.w[0], { o, H: this.spiel._herz(o), F: o.f, w0: this._boden(o), K: this.spiel.K, rig: this.app.rig, place: this.place }); this.app.avatars.krake?.gefuehl?.('staunt', 5); this.app.haptic?.(30); this._sag(setz(A.w.slice(1), V), 'ort', 2.6); } L.wt += dt; if (L.wt > 9.5 && !this.Q.length && this.qT <= 0) this._naechster(L.i); }

  /** Am Herzen des Orts: Alle, um die es geht, kommen dazu, und man entscheidet. Der Blick geht zum Kristall; so steht die Kamera draußen auf dem Weg und nicht im Wahrzeichen */
  _wahl(dt, P, Lx, nah) {
    const L = this.lauf, w0 = this._boden(L.o), H = w0.herz, d = weit(P, H), T = this.spiel._herz(L.o); [L.a, L.b].forEach((p, i) => { if (!p) return; const s = p._o === L.o.id && p._p ? p._p : (p._p = { ...H, yaw: 0, w: 0 }), a = (i ? 1 : -1) * 0.95, zx = H.x + Math.sin(Math.atan2(T.x - H.x, T.z - H.z) + a) * 2.6, zz = H.z + Math.cos(Math.atan2(T.x - H.x, T.z - H.z) + a) * 2.6, dx = zx - s.x, dz = zz - s.z, l = Math.hypot(dx, dz), geht = l > 0.4, v = Math.min(l, (l > 25 ? 7 : 3) * dt), n = geht ? w0.schiebe(s.x + (dx / l) * v, s.z + (dz / l) * v) : s, w = geht ? Math.atan2(dx, dz) : Math.atan2(P.x - s.x, P.z - s.z), yaw = (s.yaw || 0) + Math.atan2(Math.sin(w - (s.yaw || 0)), Math.cos(w - (s.yaw || 0))) * Math.min(1, dt * 5); this._stell(L, p, n.x, n.z, yaw, geht); });
    const F = L.o.f, tt = this.t; for (let i = 0; i < 14; i++) { const w = (i / 14) * TAU + tt * 0.22, r = 3.6 + 0.2 * Math.sin(tt + i); Lx.punkt(H.x + Math.cos(w) * r, H.y + 0.25 + 0.2 * Math.sin(tt * 1.6 + i * 1.3), H.z + Math.sin(w) * r, 0.42, F(i / 14), 0.85); } Lx.punkt(H.x, H.y + 0.8, H.z, 5, F(0.3), 0.16 + 0.05 * Math.sin(tt * 1.5)); this._weg(dt, P, H, Lx); if (d < 5.2) { this._schau(L.echt, P, { x: T.x, y: T.y + 2.2, z: T.z }, 2); for (let i = nah.length - 1; i >= 0; i--) if (nah[i].was === 'spReden' || Math.hypot(nah[i].x - H.x, nah[i].z - H.z) < 7) nah.splice(i, 1); nah.push({ x: P.x, y: P.y + 1, z: P.z, r: 5, was: 'abEntscheiden', tu: () => this._frage() }); }
  }
  _frage() { const L = this.lauf, { spiel } = this; if (L?.phase !== 'wahl') return; const { A, V } = L, f = setz(A.f, V); this._still(); this._stimmeOrt(L.o, f); spiel.karte(setz(A.t, V), f, [...A.o.map((q, k) => [setz(q.label, V), () => { spiel._redeZu(); this._entscheide(k); }]), [t('abNoch'), () => spiel._redeZu()]]); }
  _entscheide(k) {
    const L = this.lauf; if (L?.phase !== 'wahl') return; const { o, S, A, V, a, b, g } = L, { spiel, place } = this, E = A.o[k], H = spiel._herz(o), F = o.f, T = (o.g ||= genre(o.genre)).klang, B = spiel.leben; this._still(); L.phase = 'ende'; L.t = 0; L.k = k; this._sag(setz(E.folge, V), 'ort', 0.8); const neu = E.wandel.filter((w) => w === 'licht' ? S.W.filter((x) => x === w).length < 2 : w.startsWith('ding:') || !S.W.includes(w)); S.jung = neu.filter((w) => w.startsWith('ding:')).length || (neu.includes('licht') ? 1 : 0); L.neu = neu;
    S.h.push({ p: g.p, w: k, a: a.i, b: b?.i || 0, t: B.t, s: 0 }); if (S.h.length > 12) S.h.shift(); S.g = null; S.i = 0; S.l = false; S.t = B.t; S.n++; S.ab = this.t; for (const w of neu) { if (w.startsWith('himmel:')) S.W = S.W.filter((x) => !x.startsWith('himmel:')); if (w !== 'bewohner') S.W.push(w); } if (neu.includes('bewohner')) { const p = B._person(o.id); p.s = 0.6; B._mag(p, a, 0.6); L.gast = p; B._sag('ab_neu', { a: B._w(p) }, o.id, 0); } S.W = S.W.slice(-12); a.k = (a.k || 0) + 1; a.s = klemm((a.s || 0) + 0.5, -1, 1); if (b) { B._mag(a, b, 0.5); b.k = (b.k || 0) + 1; } B._sag(`ab_${g.p}_${k}`, { a: B._w(a), b: b ? B._w(b) : undefined, x: o.name }, o.id, 1);
    place.orte.licht(H.x, H.z, o.R * 1.6, F(0.1).map((x) => x * 1.7), 2.1, 24); spiel.K.akkord(98 * 2 ** (T?.[0] || 0), [0, 7, 12, T?.[3]?.[2] !== undefined ? 12 + T[3][2] : 16, 19, 24], 0.12, 8); this.app.haptic?.(24); this.app.avatars.krake?.gefuehl?.('staunt', 6); spiel.sichere?.(true);
  }
  /** Das Ende sieht man: Der Blick geht dorthin, wo etwas wächst */
  _ende(dt, P) {
    const L = this.lauf, { spiel, app } = this, { o, A, V } = L, E = this.wandel.O.get(o.id), D = E?.D.at(-1), r = app.rig; if (L.t < 8 && L.neu.some((w) => w.startsWith('ding:')) && D && r && (r._idle ?? 1) > 0.5) { const w = Math.atan2(D.x - P.x, P.z - D.z), z = w + (Math.sin(w - r.bearing) > 0 ? -0.4 : 0.4), d = Math.atan2(Math.sin(z - r.bearing), Math.cos(z - r.bearing)); r.bearing += d * Math.min(1, dt * 1.5); if (r.pitch !== undefined) r.pitch += (0.02 - r.pitch) * Math.min(1, dt); app.avatars.krake?.blick?.(D.x, D.y + D.h * 0.6, D.z); }
    if (L.t > 2.5 && !L.zwei) { L.zwei = 1; const H = spiel._herz(o); this.place.orte.licht(H.x, H.z, o.R * 1.6, o.f(0.6).map((x) => x * 1.5), 1.6, 34); } if (L.t < 9.5 || this.Q.length || this.qT > 0) return; const W = L.neu.map((w) => t(`ab_${w.replace(/^\w+:/, '')}`)).filter(Boolean), liste = W.length > 1 ? W.slice(0, -1).join(', ') + t('abUnd') + W.at(-1) : W[0] || ''; this._lass(L); this.lauf = null; spiel.sagt?.classList.remove('is-on'); spiel._belohne('wach', t('abKlein'), setz(A.t, V), liste ? fuell('abBleibt', liste) : ''); spiel.funke(1); this._faden(false);
  }

  /** Aufhören, ohne etwas zu verlieren */
  _halt(text = '') { const L = this.lauf; if (!L) return; if (L.phase === 'ende') { this.lauf = null; this._lass(L); this.spiel.funke?.(1); return; } L.q?.ende(); this._lass(L); this.lauf = null; this.wandel.w = null; this._still(); if (this.spiel.redet && !this.spiel.redet.wer) this.spiel._redeZu(); if (text) this.spiel.erzaehle(text, 'leise'); }
  abbruch() { this._halt(); }

  // ──────────────────────────────────────────────────────────────── Der Faden ──

  /** Ganz oben, klein: wie die Geschichte heißt und wie weit sie ist. Antippen sagt noch einmal, worum es gerade geht */
  _faden(an) { const E = this.el; if (!E) return; if (this._fa !== an) { this._fa = an; E.classList.toggle('is-on', an); } if (!an) return; const L = this.lauf, x = `${setz(L.A.t, L.V)}|${Math.min(L.i + 1, L.g.S.length)}|${L.g.S.length}|${L.phase}`; if (this._fx === x) return; this._fx = x; E.children[0].textContent = setz(L.A.t, L.V); E.children[1].replaceChildren(...Array.from({ length: L.g.S.length + 1 }, (_, i) => { const s = document.createElement('s'); if (i < L.i || (i === L.g.S.length && L.phase === 'ende')) s.className = 'war'; else if (i === L.i) s.className = 'ist'; return s; })); }
  _karteFaden() { const L = this.lauf, { spiel } = this; if (!L || spiel.redet) return; const i = Math.min(L.i, L.g.S.length - 1), q = L.g.S[i], wahl = L.phase === 'wahl', text = wahl ? t('abHerz') : `${this._satz(L.A, L.g, i, L.V)} ${fuell(`abT_${q.k}`, q.k === 'begleiten' ? (q.wen === 'b' && L.b ? L.b : L.a).n : '')}`; spiel.karte(setz(L.A.t, L.V), text, [[t('abZurueck'), () => spiel._redeZu()], [t('abRuhen'), () => { spiel._redeZu(); this._halt(t('abRuht')); this.frueh.set(L.o.id, this.t + 60); }]]); }
}
