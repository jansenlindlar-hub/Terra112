// Der Gerätebericht: was TERRA auf diesem Gerät über sich selbst weiß, als kurzer Text zum Kopieren (Einstellungen). Er verlässt das Gerät nur, wenn jemand ihn einfügt.
// Darin stehen Fassung, Gerät, Bild, Tempo, Speicher und die letzten Abbrüche. Kein Name, kein Standort, nichts aus dem Spielstand.

import { CONFIG } from '../config.js';
import { packung } from '../library/gepackt.js';

const r1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : '–'), zwei = (n) => String(n).padStart(2, '0');
const wann = (t) => { const d = new Date(t); return `${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}. ${zwei(d.getHours())}:${zwei(d.getMinutes())}`; };
/** Gerät und System, soweit der Browser sie nennt */
export function geraet() {
  const u = navigator.userAgent, ios = /OS (\d+)[_.](\d+)/.exec(u), saf = /Version\/([\d.]+)/.exec(u), heim = navigator.standalone === true || !!globalThis.matchMedia?.('(display-mode: standalone)').matches;
  const was = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Mac/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android' : 'Rechner';
  return `${was}${ios ? ` (System ${ios[1]}.${ios[2]} laut Browser)` : ''}${saf ? `, Safari ${saf[1]}` : ''}, ${heim ? 'vom Home-Bildschirm' : 'im Browser'}, Schirm ${screen.width}×${screen.height} bei ${globalThis.devicePixelRatio || 1}`;
}

/** Läuft mit: Bildzeiten der letzten halben Minute, getrennt nach Hauptfaden und Grafikkarte */
export class Mitlauf {
  constructor() { this.B = new Float32Array(1800); this.F = new Float32Array(1800); this.i = 0; this.n = 0; this.ruck = 0; this.alle = 0; }
  bild(ms, faden) { if (!(ms > 0) || ms > 1500) return; this.B[this.i] = ms; this.F[this.i] = faden; this.i = (this.i + 1) % 1800; this.n = Math.min(1800, this.n + 1); this.alle++; if (ms > 50) this.ruck++; }
  stand() { const S = [...this.B.subarray(0, this.n)].sort((a, b) => a - b), Q = [...this.F.subarray(0, this.n)].sort((a, b) => a - b), q = (L, p) => L[Math.min(L.length - 1, Math.floor(p * L.length))], s = S.reduce((a, b) => a + b, 0); return this.n ? { fps: (1000 * this.n) / s, median: q(S, 0.5), p95: q(S, 0.95), faden: q(Q, 0.5), faden95: q(Q, 0.95), ruck: (100 * this.ruck) / this.alle } : null; }
}

export function bericht(app) {
  const e = app.engine, p = e.post, g = e.governor, m = app.mitlauf?.stand(), b = e.buch?.stand(), s = app.evolution?.steer, V = app.guard?.vorfaelle || [], L = [];
  L.push(`TERRA ${CONFIG.version} · Gerätebericht vom ${wann(Date.now())}`, geraet());
  L.push(`Bild: Stufe ${e.hoechste ? 'Höchste' : { low: 'Sparsam', medium: 'Ausgewogen', high: 'Hoch' }[e.level]}${app.settings?.quality === 'auto' ? ' (automatisch)' : ''} · gezeichnet ${p.iw}×${p.ih} (${r1(g.ratio)} je Punkt, ${r1(g.min)} bis ${r1(g.max)}) · Gedächtnis ${p.w}×${p.h} · Schirm ${e.renderer.domElement.width}×${e.renderer.domElement.height}`);
  if (m) L.push(`Tempo: ${r1(m.fps)} Bilder/s · Bild ${r1(m.median)} ms, 95 % unter ${r1(m.p95)} · Hauptfaden ${r1(m.faden)} ms, 95 % unter ${r1(m.faden95)} · Grafik ${e.zaun?.ms === null ? '–' : r1(e.zaun?.ms)} ms · über 50 ms: ${r1(m.ruck)} %`);
  if (s) L.push(`Regelung: Pegel ${Math.round(s.level * 100)} % · Takt ${Math.round(1000 / s.period)}/s · wegen des Hauptfadens zu spät: ${s.faden}`);
  if (b) L.push(`Grafikspeicher: ${b.ges} MB (Texturen ${b.texturen}, Netze ${b.netze}, Zwischenbilder ${b.zwischen}, Leinwand ${b.leinwand}), höchstens ${b.spitze} · Schattierer ${e.renderer.info.programs?.length ?? '–'} · Bilder ${packung() ? 'gepackt' : 'ungepackt'}${e.sparsam ? ' · nach mehreren Abbrüchen vorsichtiger' : ''}${p.kenn === false ? ' · Figur ohne Kennung' : ''}`);
  L.push(V.length ? `Abbrüche (${V.length}):` : 'Abbrüche: keiner verzeichnet');
  for (const v of V.slice(-8).reverse()) L.push(`· ${wann(v.t)} nach ${v.nach >= 90 ? `${Math.round(v.nach / 60)} min` : `${v.nach ?? '–'} s`} · ${v.art === 'grafik' ? 'Grafikspeicher entzogen' : 'Seite beendet'} · ${v.wo || 'Ort unbekannt'}${v.tun ? `, ${v.tun}` : ''} · ${v.mb ?? '–'} MB Grafik, höchstens ${v.spitze ?? '–'} · ${v.ms ?? '–'} ms je Bild · ${v.stufe || ''} · ${v.v || ''}`);
  return L.join('\n');
}
