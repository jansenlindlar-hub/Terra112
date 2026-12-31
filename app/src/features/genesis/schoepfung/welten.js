// Neue Welten. Aus ein paar Zügen (welten_wissen.js) und einer Zahl wird ein Schnappschuss, wie ihn auch GENESIS selbst liefert
// (evolve/world.js): Land, Boden, Himmel, Arten. Die Darstellung merkt keinen Unterschied. Gespeichert wird nur die Zeile mit den
// Zügen; alles andere entsteht beim Betreten neu und immer gleich.
//
//   W = { i: 'w3', a: ['lava', 'eis'], s: Zahl, n: { de, en }, d: [Dinge, die gewünscht waren], neu: 1 (noch nicht belebt) }
//
// Wie das Land geformt ist, rechnen Prozessor (Gehen, Bewuchs) und Grafikkarte (Wasser) aus demselben Programm.

import { BODEN, LAND, bodenGLSL, bodenJS, frameGround, frameLand, moisture } from '../../../evolve/domains/land.js';
import { canon, compile, glf, makeSig, parse, toGLSL } from '../../../evolve/lang.js';
import { zoneOf } from '../../../evolve/world.js';
import { oklch } from '../../../evolve/color.js';
import { getLanguage, t } from '../../../ui/i18n.js';
import { veil } from '../../../ui/feedback.js';
import { OwnPlace } from '../place.js';
import { zufall } from '../bauhuette/entwuerfe.js';
import { AUCH, LANDFORM, ZUG } from './welten_wissen.js';
import { REZEPTE } from './wissen.js';
import { name as dingName, pruefe } from './gedanke.js';
import { KUESTE, einrichten, kuestenWelt } from '../region/kueste.js';
import { innenland } from '../innenwelt/land.js';
import { liesAkte } from '../innenwelt/akte.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), warte = (ms) => new Promise((r) => setTimeout(r, ms)), HOECHST = 240;
/** Ein Land, das als Ganzes geschrieben ist (region/land.js) */
const GANZ = makeSig({ name: 'landschaft', in: [{ n: 'x', lo: -60, hi: 60 }, { n: 'z', lo: -60, hi: 60 }], out: [{ n: 'hoehe', lo: -1, hi: 1 }] });
export const zugVon = (w) => (ZUG[w] ? w : AUCH[w] || null);

/** Bodenprogramm in einer Farbe: Muster von GENESIS, Ton aus der Palette. c: linear */
function bodenText(c) { const m = (c[0] + c[1] + c[2]) / 3, l = Math.sqrt(klemm((m - 0.05) / 0.62, 0, 1)); let a = 0, b = 0; for (let k = 0; k < 3; k++) { a += (c[k] / Math.max(m, 0.02) - 1) * Math.cos(2.0944 * k); b += (c[k] / Math.max(m, 0.02) - 1) * Math.sin(2.0944 * k); } const s = klemm(Math.hypot(a, b) / 1.5 / 0.55, 0, 1), ton = ((Math.atan2(b, a) / 6.283185) + 1) % 1, z = (x) => Math.max(0, x).toFixed(3); return `farbe = vec3(${z(ton)} + 0.05 * fleck, ${z(l * 0.94)} + 0.1 * fleck + 0.06 * korn, ${z(s)} + 0.08 * korn)`; }

/** Eine Art, die gestreut wächst wie die Pflanzen von GENESIS – aus einem Ding gemacht. nah, fern: Netze aus dem Rechenfaden */
function streuArt(W, k, d, dichte, gross, nah, fern) {
  const netz = (r) => { const n = r.p.length / 3, N = new Float32Array(n * 3), C = new Uint8Array(n * 3), P = new Float32Array(r.p.length), I = new Uint32Array(r.i.length + r.j.length); for (let i = 0; i < n; i++) { const ao = 0.45 + 0.55 * (r.c[i * 4 + 3] / 255); for (let q = 0; q < 3; q++) { P[i * 3 + q] = r.p[i * 3 + q] * gross; N[i * 3 + q] = r.n[i * 4 + q] / 127; C[i * 3 + q] = Math.round((r.c[i * 4 + q] / 255) ** 2 * 255 * ao); } } I.set(r.i, 0); I.set(r.j, r.i.length); return { position: P, normal: N, color: C, index: I, lampe: null }; }, a = netz(nah), b = netz(fern), R = REZEPTE[d.r], still = /fels|kristall|donut|eistuete|torte|koralle|kuerbis|grab|haus|hochhaus|lampe/.test(d.r), glut = d.st === 'neon' || d.st === 'licht' || d.st === 'lava' || d.r === 'leuchtpilz' ? 0.8 : 0;
  return { id: `${W.i}s${k}`, art: 'pflanze', dom: 'koerper', name: dingName(d)[getLanguage() === 'de' ? 'de' : 'en'], geist: 0, von: 'GENESIS', radius: Math.min(nah.radius * gross, 14), height: Math.max(0.4, nah.hoehe * gross), tris: a.index.length / 3, glow: glut, mesh: a, lod: b, gitter: null, masse: 1, gattung: '', ort: null, wind: still ? 0 : 0.35, habitat: (y, hang, nass, zz) => (y < 1.2 || hang > 0.62 ? 0 : (0.35 + 0.65 * (((k * 0.37 + nass * 1.7) % 1) > 0.3 ? 1 : 0.25)) * (1 - klemm((y - 260) / 200, 0, 0.8)) * (0.8 + 0.2 * zz)), dichte, gang: null, reich: 'land', schwebt: 0, schule: 0, epoche: 0, stimmung: 0, farbecht: 1, quelltext: `streu${W.i}${k}`, h: R?.h };
}
/** Die eigenen Arten von GENESIS in den Farben dieser Welt */
function gefaerbt(a, W, z) { const dichte = a.dichte * z.flora[0] * (W.innen ? 1.7 : 1); return Object.create(a, { id: { value: `${W.i}-${a.id}`, enumerable: true }, dichte: { value: dichte, enumerable: true }, quelltext: { value: `${W.i}${a.quelltext}` }, stimmung: { value: z.sm === 'grusel' ? 1 : 0, enumerable: true }, name: { value: a.name, enumerable: true } }); }

/** Der Schnappschuss einer Welt. basis: die von GENESIS (Klänge, Familie, Arten), streu: fertige Streuarten */
export function ableiten(basis, W, streu = []) {
  const Z = W.a.map((k) => ZUG[k]).filter(Boolean), z = Z[0] || ZUG.nacht, y = Z[1] || null, r = zufall(W.s), L = LANDFORM[z.land], q = L.ganz ? canon(parse(L.ganz, GANZ, null), null) : frameLand(canon(parse(L.p, LAND, null), null)), f = compile(q), I = new Float64Array(2), O = new Float64Array(1);
  const fest = !!L.ganz, amp = fest ? L.amp : L.amp * (0.82 + 0.42 * r()), ox = fest ? 0 : (r() - 0.5) * 60, oz = fest ? 0 : (r() - 0.5) * 60, k = fest ? 0.001 : (0.86 + 0.34 * r()) * 0.001, meer = z.meer !== undefined && z.meer !== null, eben = meer ? -1e5 : z.eben ?? (z.kahl ? 3.4 : -1e5), hub = (meer ? -z.meer : eben > 0 ? 6 : 0.16 * amp);
  const js0 = (x, w) => { I[0] = x * k + ox; I[1] = w * k + oz; f(I, null, O); const h = O[0] * amp + hub; return h > eben ? h : eben; }, form = W.innen ? innenland(W, js0(0, 0)) : null, js = form ? (x, w) => form.js(x, w, js0(x, w)) : js0, glsl0 = `${toGLSL(q, 'gLandK', 'Land einer abgeleiteten Welt')}\nfloat gLand(vec2 p) { return max(gLandK(p.x * ${glf(k)} + ${glf(ox)}, p.y * ${glf(k)} + ${glf(oz)}) * ${glf(amp)} + ${glf(hub)}, ${glf(eben)}); }`, glsl = form ? `${glsl0.replace('float gLand(vec2 p)', 'float gLandF(vec2 p)')}\n${form.glsl}` : glsl0;
  const F = z.F.map((c) => c.slice()); if (y && z.kahl) { F[3] = F[1].slice(); F[4] = F[2].slice(); } else if (y) { F[3] = y.F[1].slice(); F[4] = y.F[3].slice(); F[9] = y.F[9].slice(); F[5] = [(F[5][0] + y.F[5][0]) / 2, (F[5][1] + y.F[5][1]) / 2, y.F[5][2]]; } if (!fest) for (const c of F) { c[0] = klemm(c[0] + (r() - 0.5) * 0.03, 0.08, 0.99); c[2] += (r() - 0.5) * 0.02; }
  const wiese = [0, 0, 0]; oklch(F[1][0], F[1][1], F[1][2], wiese); const g = frameGround(canon(parse(bodenText(wiese), BODEN, null), null)), zug = { ...z, uhr: z.uhr, wetter: z.wetter || y?.wetter || null, ...(form ? { uhr: z.uhr ?? 11.2, wetter: null } : {}) };
  const arten = z.eigen ? [] : streu.concat(z.flora[0] > 0 ? basis.arten.filter((a) => a.dom !== 'bauwerk' && a.dom !== 'mensch' && !a.geist && (a.art === 'pflanze' || a.reich === 'meer' || r() < 0.3) && (z.sm === 'grusel' || a.stimmung !== 1)).slice(0, 14 - streu.length).map((a) => gefaerbt(a, W, z)) : basis.arten.filter((a) => a.reich === 'meer').slice(0, 3).map((a) => gefaerbt(a, W, { ...z, flora: [0.6] })));
  return { ...basis, name: W.n[getLanguage() === 'de' ? 'de' : 'en'], seed: W.s, land: { js, glsl, sea: 0, amp, feucht: moisture, zone: (h, s) => zoneOf(h, s, moisture(h, s), amp) }, boden: { glsl: bodenGLSL(g), js: bodenJS(g) }, farben: F, luft: { ...basis.luft, tint: z.tint.slice(), haze: form ? Math.min(0.5, z.haze * 0.15) : z.haze, clouds: form ? 0 : z.decke / 0.62, sunAz: fest ? 172 : (basis.luft.sunAz + 80 * (r() - 0.5) + 360) % 360, sunAlt: 48 }, bodenbild: W.a[0], arten, stimmung: Array(8).fill(z.sm === 'grusel' ? 1 : 0), orte: [], welt: W.i, zug, kahl: z.kahl ? 1 : 0, eben: eben > 0 ? eben : null, glut: z.glut || 0 };
}

export class Welten {
  constructor(S) { this.S = S; this.L = []; this.nr = 1; this.geht = false; this.da = null; }
  zustand() { return { nr: this.nr, L: this.L.map((W) => ({ i: W.i, a: W.a, s: W.s, n: W.n, d: W.d, neu: W.neu, b: W.b, ...(W.innen ? { innen: W.innen } : {}) })) }; }
  lies(j) { this.L = []; if (!j || !Array.isArray(j.L)) return; this.nr = klemm(Number(j.nr) || 1, 1, 1e5) | 0; for (const q of j.L.slice(-HOECHST)) { const a = (Array.isArray(q?.a) ? q.a : []).filter((k) => ZUG[k]).slice(0, 2); if (!a.length || !/^w\d{1,5}$/.test(q.i || '')) continue; const T = (x) => (typeof x === 'string' ? x.slice(0, 48) : ''); this.L.push({ i: q.i, a, s: klemm(Number(q.s) || 1, 1, 2 ** 31) | 0, n: { de: T(q.n?.de) || ZUG[a[0]].n[0], en: T(q.n?.en) || ZUG[a[0]].n[1] }, d: (Array.isArray(q.d) ? q.d : []).map((d) => pruefe(d)).filter(Boolean).slice(0, 6), neu: q.neu ? 1 : 0, b: klemm(Number(q.b) || 0, 0, 1e6) | 0, ...(q.innen ? { innen: liesAkte(q.innen) } : {}) }); } }
  /** Eine Welt nach Wunsch. arten: Züge, dinge: Gedanken, text: was gesagt wurde. @returns {object} */
  erfinde({ arten = [], dinge = [], name = null, s = null } = {}) {
    let a = [...new Set(arten.map(zugVon).filter(Boolean))].slice(0, 2); if (!a.length) { const K = Object.keys(ZUG).filter((k) => !ZUG[k].eigen && !ZUG[k].fest), war = new Set(this.L.slice(-6).flatMap((W) => W.a)), frei = K.filter((k) => !war.has(k)), P = frei.length ? frei : K; a = [P[Math.floor(Math.random() * P.length)]]; if (Math.random() < 0.25) { const b = K[Math.floor(Math.random() * K.length)]; if (b !== a[0] && b !== 'horror') a.push(b); } }
    const z = ZUG[a[0]], y = ZUG[a[1]], W = { i: `w${this.nr++}`, a, s: s || 1 + Math.floor(Math.random() * 2 ** 30), n: name || (y ? { de: `${y.adj[0][0].toUpperCase()}${y.adj[0].slice(1)} ${z.n[0]}`, en: `${y.adj[1][0].toUpperCase()}${y.adj[1].slice(1)} ${z.n[1]}` } : dinge[0] && !arten.length ? { de: `Welt: ${dingName(dinge[0]).de}`, en: `World: ${dingName(dinge[0]).en}` } : { de: z.n[0], en: z.n[1] }), d: dinge.slice(0, 6), neu: 1, b: 0 }; const nr = this.L.filter((q) => q.n.de.replace(/ [IVX]+$/, '') === W.n.de).length; if (nr) { const R = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII'][Math.min(7, nr)]; W.n = { de: W.n.de + R, en: W.n.en + R }; }
    this.L.push(W);
    // Platz schaffen nur bei Welten, in denen noch nie jemand war. Erst wenn es keine mehr gibt, geht die älteste, und das wird gesagt
    while (this.L.length > HOECHST) { const k = this.L.findIndex((q) => q !== W && q.neu && !this.S.bauh.s.L.some((b) => b.in === q.i)), alt = this.L.splice(k < 0 ? 0 : k, 1)[0]; if (k < 0) this.S.spiel?.sage?.(t('schWeltVoll').replace('{0}', alt.n[getLanguage() === 'de' ? 'de' : 'en']), 7000); this.S.bauh.vergissWelt(alt.i); for (const w of [...this.S.wesen.L]) if (w.welt === alt.i) this.S.wesen.weg(w); } return W;
  }
  finde(i) { return i === KUESTE ? (this.kueste ||= kuestenWelt()) : this.L.find((W) => W.i === i) || this.eigene?.get(i) || null; }          // eigene: feste Welten von INFINITY (infinity/welten/netz.js)
  get jetzt() { return this.finde(this.S.place?.welt); }

  /** Was in dieser Welt wächst, wird gebaut, bevor man ankommt */
  async _streu(W) {
    const z = ZUG[W.a[0]], y = ZUG[W.a[1]], L = [...z.streu, ...(y ? y.streu.slice(0, 2).map(([d, n, g]) => [d, n * 0.7, g]) : [])].slice(0, 5), aus = []; for (const d of W.d) { const R = REZEPTE[d.r]; if (R && !R.lebt && !d.an && (R.h || 9) * (d.gr || 1) < 5 && L.length < 6) L.push([d, 2.4 / Math.max(0.6, (R.h || 2) * (d.gr || 1)), 1]); }
    await Promise.race([Promise.all(L.map(async ([d, dichte, gross], k) => { const [a, b] = await Promise.all([this._netz(d, 0.42), this._netz(d, 0.16)]); if (a && b) aus.push([k, streuArt(W, k, d, dichte * (W.innen ? 3.4 : 1), gross * (W.innen ? 0.8 : 1), a, b)]); })), warte(9000)]); return aus.sort((p, q) => p[0] - q[0]).map((x) => x[1]);
  }
  _netz(d, fein) { return new Promise((ja) => { let da = false; const f = (r) => { if (!da) { da = true; ja(r); } }; this.S.bauh.leib(d, fein, f); setTimeout(() => f(null), 8000); }); }

  /** Hinein in eine Welt (oder heim, W = null). wo: { x, z } Ankunft, sonst der schönste Platz */
  async hinein(W, { wo = null, still = false } = {}) {
    if (this.geht) return false; this.geht = true; const S = this.S, sp = S.spiel, { app, gen } = sp, l = getLanguage() === 'de' ? 'de' : 'en', von = S.place?.welt || null; sp._redeZu(); S.wesen.absteigen(); sp.sichere(true);
    try {
      app.input.setMode('none'); await veil.show({ kicker: t(W ? 'schWelt' : 'schHeim'), name: W ? W.n[l] : gen.snap.name, meta: W ? W.a.map((k) => ZUG[k].n[l === 'de' ? 0 : 1]).join(' · ') : '' }); const streu = W ? await this._streu(W) : [], snap = W ? ableiten(gen.snap, W, streu) : gen.snap; S.bauh.verlasseWelt(); sp.raus(); gen.sound?.stimmung?.(W ? ZUG[W.a[0]].musik : null);
      const p = (gen.place = new OwnPlace({ engine: app.engine, snap })); p.eilig = true; p.welt = W ? W.i : null; S.region.bereite(W, p); if (W && snap.kahl) p.flora.kahl?.(); const a = wo || (W && W.an) || (W?.innen && S.innen.ankunft(W)) || p._start; p._start = { ...p._start, ...a }; app.world.enterOwn(p); const kurs = a.be ?? p._start.be ?? 0; app.player.spawn(a.x, a.z, p.collision.ground(a.x, a.z), kurs, 'walk'); app.rig.snap(app.player); app.rig.bearing = kurs; app.rig.pitch = 0.1; sp.wechsel(p); if (W?.eigen) await W.bereite(S, p); if (W?.innen) await S.innen.bereite(W, p, wo); if (W?.fest) { einrichten(S); S.region.baue(); S._seen(); } this.da = W; app.player.sprung = Math.max(sp.kann('sprung') ? 1.95 : 1, (W && ZUG[W.a[0]].sprung) || 1);
      const t0 = performance.now(); while (performance.now() - t0 < 16000 && !(p.terrain.pending < 8 && p.flora.todo.length < 2 && p.terrain.built > 12)) await warte(120); p.eilig = false; app.input.setMode('world'); veil.hide(); this.geht = false; sp.war = null; if (W && !still) setTimeout(() => { if (S.place === p) sp.titelText(W.n[l], t('schWeltSub')); }, 700); S.angekommen(W, von); sp.sichere(true); return true;
    } catch (e) { console.error('[genesis] Welt', e); this.geht = false; app.input.setMode('world'); veil.hide(); if (W) { sp.sage(t('schWeltFehler'), 6000); return this.hinein(null); } return false; }
  }
}
