// Film ansehen: Perspektive wählen, vor und zurück, sichern. Aufnahmen liegen auf dem Gerät (IndexedDB) und gehen als Datei hinaus und wieder herein (labor/lager.js).
import { h, datei } from '../features/genesis/labor/huelle.js';
import { alle, loesche as tilge, schreibe } from '../features/genesis/labor/lager.js';
import { PERSPEKTIVEN } from './mitschnitt.js';

const VORN = 'infinity/film/';
export const lade = async () => (await alle(VORN)).sort((a, b) => b.zeit - a.zeit), loesche = (z) => tilge(VORN + z, 'buch');
/** Höchstens zwölf auf dem Gerät. Ist es voll, wird nichts still gelöscht: Es kommt eine Meldung */
export async function sichere(A) { if ((await lade()).length >= 12) throw new Error('Es liegen schon zwölf Filme hier. Sichere einen als Datei und lösche ihn, dann passt der nächste.'); await schreibe(VORN + A.zeit, A, 'buch'); return A; }
const zeit = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Video aus dem laufenden Film. @returns {{ stopp: () => Promise<Blob|null> }|null} */
export function filme(app) {
  const c = app.engine.renderer.domElement; if (!c.captureStream || typeof MediaRecorder === 'undefined') return null; const S = c.captureStream(30), s = app.sound; let ziel = null; try { if (s?.ctx && s.master) { ziel = s.ctx.createMediaStreamDestination(); s.master.connect(ziel); for (const a of ziel.stream.getAudioTracks()) S.addTrack(a); } } catch { /* ohne Ton */ }
  const art = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)); let R; try { R = new MediaRecorder(S, { ...(art ? { mimeType: art } : {}), videoBitsPerSecond: 8e6 }); } catch { return null; } const T = []; R.ondataavailable = (e) => { if (e.data?.size) T.push(e.data); }; R.start(1000);
  return { stopp: () => new Promise((ja) => { R.onstop = () => { try { if (ziel) s.master.disconnect(ziel); } catch { /* schon getrennt */ } ja(T.length ? new Blob(T, { type: R.mimeType || 'video/mp4' }) : null); }; if (R.state !== 'inactive') R.stop(); else ja(null); }) };
}
export class Filmleiste {
  constructor(app) { this.app = app; this.el = null; }
  get M() { return this.app.infinity.mit; }
  async zeige(A, wie = 'gespielt') {
    const M = this.M; this.weg(); if (!M.spiele(A, { wie, ende: () => this.weg() })) return false; const zeugen = M.zeugen(A), name = (k) => (k[0] === 'p' ? k.slice(2) : k === 's' ? 'Der Decker' : `Horcher ${+k.slice(2) + 1}`), lauf = h('input', { type: 'range', min: 0, max: A.dauer, step: 0.05, value: 0, 'aria-label': 'Stelle im Film', oninput: () => { const F = M.laeuft; if (F) { F.t = +lauf.value; F.i = 0; F.J = {}; F.e = A.E.findIndex((e) => e.t >= F.t); F.steht = false; } } }), uhr = h('span', { class: 'if-film-uhr' }), pause = h('button', { type: 'button', class: 'ghost', text: 'Anhalten', onclick: () => { const F = M.laeuft; if (F) { F.pause = !F.pause; pause.textContent = F.pause ? 'Weiter' : 'Anhalten'; } } });
    const wahl = h('select', { class: 'if-film-wahl', 'aria-label': 'Von wo zusehen', onchange: () => { const [w, z] = wahl.value.split('|'); M.setzeWie(w, z || null); } }, [...Object.entries(PERSPEKTIVEN).filter(([k]) => k !== 'zeuge').map(([k, n]) => h('option', { value: k, text: n })), ...zeugen.map((k) => h('option', { value: `zeuge|${k}`, text: `Mit den Augen: ${name(k)}` }))]); wahl.value = wie;
    const video = h('button', { type: 'button', class: 'ghost', text: 'Als Video', onclick: async () => { const V = filme(this.app); if (!V) { video.textContent = 'Geht hier nicht'; return; } video.disabled = true; video.textContent = 'Nimmt auf …'; const F = M.laeuft; F.t = 0; F.i = 0; F.J = {}; F.e = 0; F.pause = false; F.ende = async () => { const b = await V.stopp(); this.weg(); if (b) datei(`TERRA-Film-${new Date(A.zeit).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${/mp4/.test(b.type) ? 'mp4' : 'webm'}`, b, b.type); }; } });
    this.el = h('div', { class: 'if-film' }, h('div', { class: 'if-film-zeile' }, pause, lauf, uhr), h('div', { class: 'if-film-zeile' }, wahl, video, h('button', { type: 'button', class: 'ghost', text: 'Ende', onclick: () => M.halt() }))); document.body.append(this.el); const takt = () => { const F = M.laeuft; if (!F || !this.el) return; if (document.activeElement !== lauf) lauf.value = F.t; uhr.textContent = `${zeit(F.t)} von ${zeit(A.dauer)}`; this._r = requestAnimationFrame(takt); }; takt(); return true;
  }
  weg() { cancelAnimationFrame(this._r); this.el?.remove(); this.el = null; }
}
