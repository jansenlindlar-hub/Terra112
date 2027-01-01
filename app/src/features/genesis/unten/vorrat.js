// Vorrat der Unterwelt: eingescannte Oberflächen (Fels, Mauerwerk, Dielen, Rost …), Möbel und Museumsstatuen aus
// assets/library/unten. Je Oberfläche zwei Bilder: Farbe (Farbe · Verdeckung) und Form (Neigung x, y · Rauheit · Höhe).
//
// Auf der Grafikkarte liegt nur, was gerade vorkommt. Alles zusammen wären auf dem Telefon 180 MB, und eine Höhle im Kalk braucht
// davon drei Gesteine und kein einziges Möbel. Darum hat jede Lage erst dann einen Platz im Bildstapel, wenn etwas daraus gebaut ist: bau.js
// meldet, welche Oberflächen in seinen Netzen stehen (brauche) und welche Möbel ein Haus aufstellt (miete). Welche Lage auf welchem Platz
// liegt, steht in einer kleinen Tafel, die der Schattierer liest (licht.js, platz). Reichen die Plätze nicht, entsteht ein größerer Stapel, und die
// Grafikkarte trägt die Bilder selbst hinüber. Verlässt man die Tiefe, ist alles sofort wieder frei: Oben wird der Speicher gebraucht.
//
// Seit Fassung 0.24 liegen die Bilder auf jedem Gerät, das die Packung der Grafikkarte liest (flaechenstapel.js, packung), gepackt da (tools/unten/astc.py). Auf dem iPhone waren es vorher
// bis zu 180 MB bei verkleinerten Bildern, und daran ist die Unterwelt abgestürzt; jetzt sind es 42 MB bei voller Feinheit. Dort hat jede Lage von Anfang an ihren Platz, nichts zieht mehr um.

import * as THREE from '../../../../vendor/three.min.js';
import { loadFiles, getItem, fileUrl } from '../../../library/library.js';
import { makeArray, nextFrame } from '../../../render/materials/city-library.js';
import { leseGepackt, legeGepackt, packStapel, packung } from '../bauhuette/flaechenstapel.js';
import { GESTEIN, LAGE, WEITE, NLAGEN } from './lagen.js';

export { LAGE, WEITE, NLAGEN };
/** So viele Bilder haben die Möbel (moebel.json) */
export const NMOEBEL = 32;
/** Was beim Betreten schon da sein muss. In den Höhlen im Kalk stehen keine Häuser: Wand, Decke und Boden genügen, der Rest kommt, wenn etwas daraus gebaut ist */
export const KALK = { lagen: GESTEIN.karst[0].map((n) => LAGE[n]), moebel: false }, ALLES = { lagen: Object.values(LAGE).filter((n) => n < 16), moebel: true };
/**
 * Kantenlängen je Stufe: Farbe und Form der Oberflächen, Farbe und Form der Möbel. In einem Haus der Unterwelt kommen fast alle Oberflächen vor und bis zu dreißig Möbelbilder; auf der mittleren Stufe – und damit
 * auf jedem Telefon – ist dort die Form kleiner als die Farbe. Man sieht es kaum: Die Möbel haben ihre Rundungen im Netz, und an den Wänden liegt aus der Nähe eine zweite, feinere Lage (stoffe.js, FEIN)
 */
const MASS = { high: () => [[1024, 1024], [512, 512]], medium: (haus) => (haus ? [[768, 512], [512, 256]] : [[768, 768], [512, 256]]), low: () => [[384, 384], [256, 256]] };
/** Gepackt: volle Feinheit auf jeder Stufe außer der sparsamsten; Farbe in Blöcken von 6, Form von 5 Punkten */
const GEPACKT = { voll: [[1024, 1024], [512, 512]], low: [[512, 512], [256, 256]] }, BLOCK = [6, 5];

const NAME = Object.fromEntries(Object.entries(LAGE).map(([k, v]) => [v, k])), leer = (w) => { const t = new THREE.DataArrayTexture(new Uint8Array([...w, ...w]), 1, 1, 2); t.needsUpdate = true; return t; };
const hole = (q) => fetch(q).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(leseGepackt);
async function flaeche(quelle) { const b = quelle instanceof Blob ? quelle : await fetch(quelle).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }); if (typeof createImageBitmap === 'function') { try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { /* ältere Browser: über ein Bild */ } } return new Promise((ja, nein) => { const m = new Image(), u = URL.createObjectURL(b); m.onload = () => { URL.revokeObjectURL(u); ja(m); }; m.onerror = () => { URL.revokeObjectURL(u); nein(new Error('Bild')); }; m.src = u; }); }

/** Zwei gleich geordnete Bildstapel, Farbe und Form, mit Plätzen statt fester Lagen */
export class Stapel {
  /** @param {object} o { renderer, k: Kantenlängen von Farbe und Form, n: so viele Lagen gibt es, an: Schärfe schräg gesehener Flächen, je Stapel, ersatz: Farbe und Form, solange nichts da ist } */
  constructor({ renderer, k, n, an, ersatz, gepackt = false }) { Object.assign(this, { renderer, k, n, an, gepackt, plaetze: 0, frei: [], wer: [] }); this.platz = { value: new Float32Array(n).fill(-1) }; this.farbe = { value: leer(ersatz[0]) }; this.form = { value: leer(ersatz[1]) }; }
  hat(i) { return this.platz.value[i] >= 0 || this.wer.includes(i); }
  get belegt() { return this.plaetze - this.frei.length; }
  /** Für diese Zahl von Lagen reicht der Platz danach sicher */
  weite(zahl) {
    if (zahl <= this.plaetze) return; if (this.gepackt && this.plaetze) return; if (this.gepackt) { [this.farbe, this.form].forEach((u, i) => { u.value.dispose(); u.value = packStapel(this.renderer, this.k[i], this.n, BLOCK[i], this.an[i]); }); this.plaetze = this.n; this.frei = Array.from({ length: this.n }, (_, i) => i); return; }
    const { renderer: R } = this, gl = R.getContext(), st = R.state, alt = this.plaetze, T = (t) => R.properties.get(t).__webglTexture; this.plaetze = Math.min(this.n, zahl);
    for (const [u, a, k] of [[this.farbe, this.an[0], this.k[0]], [this.form, this.an[1], this.k[1]]]) {
      const t = makeArray(R, k, this.plaetze, false, a); if (alt) { const f = gl.createFramebuffer(), war = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); st.bindTexture(gl.TEXTURE_2D_ARRAY, T(t)); for (let p = 0; p < alt; p++) { gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T(u.value), 0, p); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, p, 0, 0, k, k); } gl.bindFramebuffer(gl.READ_FRAMEBUFFER, war); gl.deleteFramebuffer(f); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); st.unbindTexture(); }
      u.value.dispose(); u.value = t;
    }
    for (let p = alt; p < this.plaetze; p++) this.frei.push(p);
  }
  /** Legt die beiden Bilder einer Lage ab. Zu sehen ist sie erst nach fertig() */
  lege(i, farbe, form) {
    if (!this.frei.length) this.weite(this.plaetze + 1); const p = this.frei.shift(); if (this.gepackt) { this.wer[p] = i; legeGepackt(this.renderer, this.farbe.value, p, farbe); legeGepackt(this.renderer, this.form.value, p, form); return; }
    const { renderer: R } = this, gl = R.getContext(), st = R.state, q = st.pixelStorei ? (a, b) => st.pixelStorei(a, b) : (a, b) => gl.pixelStorei(a, b); this.wer[p] = i;
    for (const [u, d, k] of [[this.farbe, farbe, this.k[0]], [this.form, form, this.k[1]]]) { st.bindTexture(gl.TEXTURE_2D_ARRAY, R.properties.get(u.value).__webglTexture); q(gl.UNPACK_FLIP_Y_WEBGL, false); q(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); q(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); q(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, p, k, k, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); st.unbindTexture(); }
  }
  /** Rechnet die Verkleinerungen und trägt alles Abgelegte in die Tafel ein */
  fertig() { const { renderer: R } = this, gl = R.getContext(); if (!this.gepackt) for (const u of [this.farbe, this.form]) { R.state.bindTexture(gl.TEXTURE_2D_ARRAY, R.properties.get(u.value).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); R.state.unbindTexture(); } this.wer.forEach((i, p) => { if (i !== undefined) this.platz.value[i] = p; }); }
  /** Macht den Platz einer Lage frei, die nirgends mehr vorkommt */
  raeume(i) { const p = this.wer.indexOf(i); if (p < 0) return; delete this.wer[p]; this.platz.value[i] = -1; this.frei.push(p); }
  weg() { this.farbe.value.dispose(); this.form.value.dispose(); this.plaetze = 0; this.frei = []; this.wer = []; this.platz.value.fill(-1); }
}

class Vorrat {
  constructor(renderer, stufe, haus = true) {
    const scharf = renderer.capabilities.getMaxAnisotropy(), pack = packung(renderer), ps = pack && typeof fileUrl('unten', 'fels', 'a') === 'string', pm = pack && !!getItem('unten', 'moebel')?.meta?.gepackt && typeof fileUrl('unten', 'moebel', 'c') === 'string', G = GEPACKT[stufe] || GEPACKT.voll, [us, um] = (MASS[stufe] || MASS.medium)(haus), ks = ps ? G[0] : us, km = pm ? G[1] : um;
    this.stein = new Stapel({ renderer, k: ks, n: NLAGEN, gepackt: ps, an: [Math.min(6, scharf), Math.min(4, scharf)], ersatz: [[120, 112, 104, 220], [128, 128, 190, 128]] });
    this.moebel = new Stapel({ renderer, k: km, n: NMOEBEL, gepackt: pm, an: [2, 2], ersatz: [[90, 70, 60, 230], [128, 128, 170, 0]] }); this.modelle = {}; this.zahl = {}; this.soll = new Set(); this.msoll = new Set(); this.kaputt = new Set(); this.aus = false;
  }
  _brett(s) { return ((this.bretter ||= {})[s] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = s; return c.getContext('2d', { willReadFrequently: true }); })()); }
  /** Farbe, Form und Höhe einer Lage zu zwei Bildern mit je vier Kanälen. X: Ausschnitt [x, y, Breite] in jedem der drei Bilder, sonst alles */
  _packe(S, B, X = null) {
    const lies = (q, k) => { const g = this._brett(k); g.clearRect(0, 0, k, k); if (X) g.drawImage(B[q], ...X[q], X[q][2], 0, 0, k, k); else g.drawImage(B[q], 0, 0, k, k); return g.getImageData(0, 0, k, k).data; }, [kc, kf] = S.k, c = lies(0, kc), h = lies(2, kc), f = lies(1, kf), H = kf === kc ? h : lies(2, kf), a = new Uint8Array(kc * kc * 4), b = new Uint8Array(kf * kf * 4);
    for (let i = 0; i < a.length; i += 4) { a[i] = c[i]; a[i + 1] = c[i + 1]; a[i + 2] = c[i + 2]; a[i + 3] = h[i + 1]; } for (let i = 0; i < b.length; i += 4) { b[i] = f[i]; b[i + 1] = f[i + 1]; b[i + 2] = f[i + 2]; b[i + 3] = H[i]; } return [a, b];
  }

  /** Gepackte Dateien kommen zu sechst voraus vom Netz. Auf die Grafikkarte geht weiter eine je Bild, aber es wartet nicht mehr eine Datei auf die andere */
  _voraus(W) { const V = (this.vorn ||= new Map()); for (const w of W) { if (V.size >= 6) return; if (!V.has(w)) { const p = hole(w); p.catch(() => {}); V.set(w, p); } } }
  _nimm(w) { const V = (this.vorn ||= new Map()), p = V.get(w) || hole(w); V.delete(w); return p; }

  /** Diese Oberflächen kommen vor. Was fehlt, wird nebenher geholt, eine Lage je Bild. @param {Iterable<number>} L Nummern (lagen.js) @returns {Promise<void>} */
  brauche(L) { for (const i of L) if (i >= 0 && i < NLAGEN && !this.stein.hat(i) && !this.kaputt.has(i)) this.soll.add(i); if (this.aus || (!this.soll.size && !this.laeuft)) return Promise.resolve(); return (this.laeuft ||= this._hole().finally(() => { this.laeuft = null; })).then(() => (this.soll.size ? this.brauche([]) : undefined)); }
  async _hole() {
    while (this.soll.size && !this.aus) {
      if (this.stein.frei.length < this.soll.size) this.stein.weite(this.stein.belegt + this.soll.size); const i = this.soll.values().next().value; try { if (this.stein.gepackt) { this._voraus([...this.soll].map((k) => fileUrl('unten', NAME[k], 'a'))); const q = await this._nimm(fileUrl('unten', NAME[i], 'a')); if (this.aus) return; this.stein.lege(i, ...q); this.soll.delete(i); if (!this.soll.size) break; await nextFrame(); continue; } const B = await Promise.all(['c', 'f', 'h'].map((s) => flaeche(fileUrl('unten', NAME[i], s)))); if (this.aus) return; this.stein.lege(i, ...this._packe(this.stein, B)); for (const b of B) b.close?.(); } catch (e) { this.kaputt.add(i); console.info('[genesis] Oberfläche', NAME[i], String(e?.message || e)); }
      this.soll.delete(i); await nextFrame();
    } if (!this.aus) this.stein.fertig();
  }

  /** Ein Haus stellt diese Möbel auf. Ihre Bilder bleiben, bis gib() für jedes Haus gekommen ist und jemand den Platz braucht */
  miete(M) { const neu = new Set(); for (const n of M) { this.zahl[n] = (this.zahl[n] || 0) + 1; for (const i of this.modelle[n]?.bilder || []) if (!this.moebel.hat(i)) neu.add(i); } for (const i of neu) this.msoll.add(i); return this._hol(); }
  _hol() { if (this.aus || (!this.msoll.size && !this.mlaeuft)) return Promise.resolve(); return (this.mlaeuft ||= this._holeMoebel().catch((e) => { console.info('[genesis] Möbelbilder:', String(e?.message || e)); this.msoll.clear(); }).finally(() => { this.mlaeuft = null; })).then(() => this.msoll.size ? this._hol() : undefined); }
  gib(M) { for (const n of M) if (this.zahl[n]) this.zahl[n]--; }
  async _holeMoebel() {
    const S = this.moebel, { spalten: sp, teile } = getItem('unten', 'moebel').meta, G = ['c', 'f', 'h'].map((s) => fileUrl('unten', 'moebel', s)); let B = null;
    // Die drei ganzen Blätter belegen ausgepackt 81 MB. Darum liegt jedes Möbelbild auch einzeln da (moebel/c-00.webp …); das Blatt ist nur noch der Ersatz, wenn eines fehlt
    const hol = async (i) => { if (!B && teile && G.every((q) => typeof q === 'string')) { try { return { Q: await Promise.all(G.map((q) => flaeche(q.replace(/moebel-([cfh])\.webp/, `moebel/$1-${String(i).padStart(2, '0')}.webp`)))), eigen: true }; } catch { /* dann das ganze Blatt */ } } B ||= await Promise.all(G.map(flaeche)); return { Q: B, X: B.map((b) => { const w = b.width / sp; return [(i % sp) * w, Math.floor(i / sp) * w, w]; }) }; };
    while (this.msoll.size && !this.aus) {
      const fehlt = this.msoll.size; if (S.frei.length < fehlt) { const da = new Set(Object.keys(this.zahl).filter((n) => this.zahl[n] > 0).flatMap((n) => this.modelle[n]?.bilder || [])); for (const i of S.wer.slice()) if (i !== undefined && !da.has(i) && S.frei.length < fehlt) S.raeume(i); } S.weite(S.belegt + fehlt);
      const i = this.msoll.values().next().value; if (S.gepackt) { const w = (k) => G[0].replace(/moebel-c\.webp/, `moebel/${String(k).padStart(2, '0')}.astc`); this._voraus([...this.msoll].map(w)); const q = await this._nimm(w(i)); if (this.aus) break; S.lege(i, ...q); this.msoll.delete(i); if (!this.msoll.size) S.fertig(); await nextFrame(); continue; }
      const { Q, X, eigen } = await hol(i); if (!this.aus) S.lege(i, ...this._packe(S, Q, X)); if (eigen) for (const b of Q) b.close?.(); if (this.aus) break; this.msoll.delete(i); if (!this.msoll.size) S.fertig(); await nextFrame();
    } for (const b of B || []) b.close?.();
  }
  /** Die Netze der Möbel; bilder: ihre Lagen im Möbelstapel. 253 und mehr sind gerechnete Stoffe (stoffe.js) */
  async _netze() {
    const hol = (s) => { const q = fileUrl('unten', 'moebel', s); return Promise.resolve(q instanceof Blob ? new Response(q) : fetch(q)); }, [liste, netz] = await Promise.all([hol('liste').then((r) => r.json()), hol('netz').then((r) => r.arrayBuffer())]), D = new DataView(netz), PB = liste.punkt, I = new Uint16Array(netz, liste.punkte * PB, liste.zahlen);
    for (const [name, m] of Object.entries(liste.modelle)) { const p = new Float32Array(m.nv * 3), no = new Float32Array(m.nv * 3), u = new Float32Array(m.nv * 2), l = new Float32Array(m.nv); for (let k = 0; k < m.nv; k++) { const o = (m.v + k) * PB; for (let a = 0; a < 3; a++) { p[k * 3 + a] = m.lo[a] + (D.getUint16(o + a * 2, true) / 65535) * m.s[a]; no[k * 3 + a] = D.getInt8(o + 6 + a) / 127; } l[k] = D.getUint8(o + 9); u[k * 2] = m.ul[0] + (D.getUint16(o + 10, true) / 65535) * m.us[0]; u[k * 2 + 1] = m.ul[1] + (D.getUint16(o + 12, true) / 65535) * m.us[1]; } this.modelle[name] = { p, n: no, u, l, i: I.slice(m.i, m.i + m.ni), masse: m.s, geo: null, bilder: [...new Set(l)].filter((x) => x < NMOEBEL) }; }
  }
  weg() { this.aus = true; this.vorn = null; this.stein.weg(); this.moebel.weg(); for (const m of Object.values(this.modelle)) m.geo?.dispose(); this.bretter = null; }
}

let P = null, da = null, frist = 0, nutzer = 0;
async function lade(renderer, stufe, was) { if (!(await loadFiles('unten'))) throw new Error('Vorrat fehlt'); const V = new Vorrat(renderer, stufe, was.moebel); await Promise.all([V.brauche(was.lagen), was.moebel ? V._netze().catch((e) => console.info('[genesis] Möbel der Tiefe:', String(e?.message || e))) : null]); if (was.lagen.every((i) => V.kaputt.has(i))) { V.weg(); throw new Error('keine Oberfläche da'); } return V; }
/** Einfarbige Stapel, falls die Bibliothek fehlt */
function ersatz(renderer) { const V = new Vorrat(renderer, 'low'); for (const S of [V.stein, V.moebel]) S.platz.value.fill(0); for (let i = 0; i < NLAGEN; i++) V.kaputt.add(i); return V; }
/**
 * Holt den Vorrat, soweit er gebraucht wird (was: KALK oder ALLES), und hält ihn drei Minuten bereit; danach muss jemand damit bauen
 * @param {string} stufe engine.tierId, nicht level: Auch auf einem Telefon, das auf „Hoch“ zeichnet, sind die Bilder nur so groß wie auf der mittleren Stufe @returns {Promise<Vorrat>}
 */
export function vorrat(renderer, stufe = 'medium', was = ALLES) {
  if (!P) { const p = (P = lade(renderer, stufe, was).catch((e) => { console.info('[genesis] Vorrat der Tiefe:', String(e?.message || e)); return ersatz(renderer); }).then((V) => { if (P === p) da = V; else V.weg(); return V; })); } vorratWeg(180000);
  return P.then(async (V) => { await Promise.all([V.brauche(was.lagen), was.moebel && !V.kaputt.size && !Object.keys(V.modelle).length ? V._netze().catch(() => {}) : null]); return V; });
}
export const vorratDa = () => da;
let vorgeholt = false;
/**
 * Wer auf einen Schacht zugeht, soll beim ersten Abstieg nicht im Dunkeln warten: Die gepackten Bilder der Tiefe (43 MB) kommen schon jetzt vom Netz aufs Gerät, drei zugleich und ohne Eile.
 * Der Service Worker legt sie ab; auf die Grafikkarte kommt davon noch nichts. Was schon da ist, wird nicht noch einmal gelesen
 */
export async function vorholen(renderer) {
  if (vorgeholt || da || !navigator.serviceWorker?.controller || !packung(renderer) || !(await loadFiles('unten'))) return; vorgeholt = true; const c = fileUrl('unten', 'moebel', 'c');
  const W = [...Object.keys(LAGE).map((n) => fileUrl('unten', n, 'a')), ...(typeof c === 'string' && getItem('unten', 'moebel').meta.gepackt ? Array.from({ length: NMOEBEL }, (_, i) => c.replace(/moebel-c\.webp/, `moebel/${String(i).padStart(2, '0')}.astc`)) : [])].filter((w) => typeof w === 'string');
  const einer = async () => { for (let w; (w = W.shift());) { try { if (!(await caches.match(w))) await (await fetch(w, { priority: 'low' })).arrayBuffer(); } catch { /* dann kommt sie beim Abstieg */ } } }; await Promise.all([einer(), einer(), einer()]);
}
/** Jemand baut damit (Bau): So lange bleibt er. Hört der Letzte auf, ist der Speicher gleich darauf frei */
export function vorratAn() { nutzer++; clearTimeout(frist); }
export function vorratAus() { nutzer = Math.max(0, nutzer - 1); vorratWeg(600); }
/** Gibt den Speicher frei, wenn nach dieser Zeit niemand damit baut */
export function vorratWeg(ms = 45000) { clearTimeout(frist); if (nutzer) return; frist = setTimeout(() => { if (nutzer) return; da?.weg(); da = P = null; }, ms); }
/** Netz eines Möbels (einmal gebaut, von allen Zimmern geteilt) */
export function moebel(name) { const m = da?.modelle[name]; if (!m) return null; if (!m.geo) { const g = (m.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.n, 3)); g.setAttribute('aU', new THREE.BufferAttribute(m.u, 2)); g.setAttribute('aL', new THREE.BufferAttribute(m.l, 1)); g.setIndex(new THREE.BufferAttribute(m.i, 1)); g.computeBoundingSphere(); } return m.geo; }
