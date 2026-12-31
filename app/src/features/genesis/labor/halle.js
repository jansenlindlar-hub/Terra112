// Die Laborhalle: ein Rundumbild aus der Mitte des Baus (tools/labor/halle.py, gerechnet aus echten Scans und Fotooberflächen). Wischen dreht den Blick, was in der Mitte steht, kann man betreten.
// Gezeichnet wird auf eine 2D-Fläche in schmalen Streifen mit echter Perspektive: gerade Kanten bleiben gerade. Keine zweite 3D-Szene, gerechnet wird nur, solange sich etwas bewegt.
import { Z, h, zeichen } from './huelle.js';
const TAU = 2 * Math.PI, V0 = -0.62, V1 = 0.56, KACHELN = 7, RAND = 24, ORDNER = new URL('../../../../assets/library/labor/', import.meta.url).href;
/** Reihenfolge der Plätze im Kreis, im Uhrzeigersinn, und worauf der Blick beim Hineingehen zielt (Höhe über dem Auge, geteilt durch die Entfernung) */
export const PLAETZE = [['nacht', -0.1], ['auftrag', -0.08], ['entwicklung', -0.12], ['analyse', -0.1], ['voynich', -0.14], ['zeitreise', -0.04], ['werkstatt', -0.08], ['bau', -0.14], ['figur', -0.03], ['film', -0.05], ['zeigen', 0], ['funde', 0], ['blind', -0.06], ['claude', -0.12]];
export const bildVon = (id, klein = false) => `${ORDNER}${id}${klein ? '-k' : ''}.webp`;
const kurz = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches; let zuletzt = 0;
/** Abend ist die Grundfassung. Bei Nacht (Uhr dieses Geräts) leuchten nur die Lampen, sofern es das Nachtbild gibt */
export const tageszeit = (d = new Date()) => (d.getHours() >= 20 || d.getHours() < 7 ? '-nacht' : '');
export class Halle {
  /** raeume: [{ id, name, text }], hinein(id): öffnet den Raum */
  constructor(raeume, hinein) {
    this.R = PLAETZE.map(([id, hoch]) => ({ ...raeume.find((r) => r.id === id), hoch })); this.hinein = hinein; this.blick = (zuletzt * TAU) / PLAETZE.length; this.tempo = 0; this.nah = 1; this.zielV = (V0 + V1) / 2; this.bilder = [];
    this.f = h('canvas', { class: 'halle-bild', 'aria-hidden': 'true' }); this.name = h('b'); this.text = h('span'); this.los = h('button', { type: 'button', class: 'halle-los', onclick: () => this.betritt() }, this.name, this.text);
    this.wurzel = h('div', { class: 'halle', role: 'group', 'aria-label': 'Rundblick durch das Labor' }, this.f, h('div', { class: 'halle-fuss' }, h('button', { type: 'button', class: 'halle-weiter', 'aria-label': 'Platz davor', onclick: () => this.geh(-1) }, zeichen(Z.links)), this.los, h('button', { type: 'button', class: 'halle-weiter', 'aria-label': 'Nächster Platz', onclick: () => this.geh(1) }, zeichen(Z.rechts)))); this._hoere(); this._schild(); this.beob = new ResizeObserver(() => this._mass()); this.beob.observe(this.f); this._lade();
  }
  get platz() { return Math.round(((this.blick / TAU) % 1 + 1) * PLAETZE.length) % PLAETZE.length; }
  async _lade() { const w = tageszeit(), hol = (n, z) => new Promise((ja, nein) => { const b = new Image(); b.decoding = 'async'; b.onload = () => ja(b); b.onerror = nein; b.src = `${ORDNER}rund${z}-${n}.webp`; }), mitte = Math.floor((((this.blick / TAU + 0.5) % 1 + 1) % 1) * KACHELN); const reihe = [0, 1, -1, 2, -2, 3, -3].map((d) => (mitte + d + KACHELN) % KACHELN); for (const n of reihe) { if (this.zu) return; try { this.bilder[n] = await hol(n, w).catch(() => (w ? hol(n, '') : Promise.reject(new Error('fehlt')))); this.mal(); } catch { this.wurzel.classList.add('ohne-bild'); } } }
  _mass() { const b = this.f.clientWidth, hh = this.f.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!b || !hh) return; this.b = b; this.hh = hh; this.d = d; this.f.width = Math.round(b * d); this.f.height = Math.round(hh * d); this.mal(); }
  /** Ein Streifen je acht Bildpunkte: Winkel, Stelle im Rundbild und Höhe folgen aus der Lage auf dem Schirm */
  mal() {
    const g = this.f.getContext('2d', { alpha: false }), W = this.f.width, H = this.f.height; if (!W || !H) return; const f = (H * this.nah) / (V1 - V0), s = Math.max(4, Math.round(8 * this.d)), cy = H / 2 + ((V0 + V1) / 2 + (this.zielV - (V0 + V1) / 2) * (1 - 1 / this.nah)) * f; g.imageSmoothingQuality = 'high';
    for (let x = 0; x < W; x += s) {
      const a = Math.atan((x + s / 2 - W / 2) / f), u = ((((this.blick + a) / TAU + 0.5) % 1) + 1) % 1, n = Math.min(KACHELN - 1, Math.floor(u * KACHELN)), B = this.bilder[n], k = 1 / Math.cos(a), y0 = cy - V1 * f * k, hoch = (V1 - V0) * f * k; if (!B) { g.fillStyle = '#0f1a27'; g.fillRect(x, 0, s, H); continue; }
      const bw = B.naturalWidth - RAND, sx = (u * KACHELN - n) * bw, sw = Math.max(0.5, (s * Math.cos(a) ** 2 * bw * KACHELN) / (f * TAU)); g.drawImage(B, Math.max(0, sx - sw / 2), 0, sw + 0.6, B.naturalHeight, x, y0, s + 1, hoch);
    }
  }
  _hoere() {
    const e = this.f; let p = null, x0 = 0, t0 = 0, weg = 0; e.addEventListener('pointerdown', (v) => { if (p !== null || this.geht) return; p = v.pointerId; x0 = v.clientX; t0 = v.timeStamp; weg = 0; this.tempo = 0; this.ziel = null; e.setPointerCapture?.(p); });
    e.addEventListener('pointermove', (v) => { if (v.pointerId !== p) return; const dx = v.clientX - x0, dt = Math.max(1, v.timeStamp - t0), w = -dx / ((this.hh * this.nah) / (V1 - V0)); weg += Math.abs(dx); x0 = v.clientX; t0 = v.timeStamp; this.blick += w; this.tempo = 0.7 * this.tempo + 0.3 * ((w / dt) * 1000); this._schild(); this.mal(); });
    const los = (v) => { if (v.pointerId !== p) return; p = null; if (weg < 8 && v.type === 'pointerup') { const r = e.getBoundingClientRect(), a = Math.atan((v.clientX - r.left - r.width / 2) / ((this.hh * this.nah) / (V1 - V0))), n = Math.round(((((this.blick + a) / TAU) % 1) + 1) * PLAETZE.length) % PLAETZE.length; if (n === this.platz) this.betritt(); else this.zu_(n); return; } if (v.timeStamp - t0 > 90) this.tempo = 0; this._lauf(); }; e.addEventListener('pointerup', los); e.addEventListener('pointercancel', los);
  }
  /** Ausrollen, dann sanft vor dem nächsten Platz stehen bleiben */
  _lauf() { if (this.uhr) return; let t = performance.now(); const takt = (n) => { this.uhr = 0; if (this.zu || !this.wurzel.isConnected) return; const dt = Math.min(0.05, (n - t) / 1000); t = n; if (this.ziel == null && Math.abs(this.tempo) < 0.55) { this.ziel = (Math.round(((this.blick + this.tempo * 0.25) / TAU) * PLAETZE.length) * TAU) / PLAETZE.length; } if (this.ziel != null) { const d = this.ziel - this.blick; this.tempo += (d * 42 - this.tempo * 12.5) * dt; } else this.tempo *= Math.exp(-2.1 * dt); this.blick += this.tempo * dt; this._schild(); this.mal(); if (this.ziel != null && Math.abs(this.ziel - this.blick) < 0.0006 && Math.abs(this.tempo) < 0.004) { this.blick = this.ziel; this.mal(); return; } this.uhr = requestAnimationFrame(takt); }; this.uhr = requestAnimationFrame(takt); }
  zu_(n) { const w = this.blick + kurz((n * TAU) / PLAETZE.length - this.blick); this.ziel = w; if (ruhig()) { this.blick = w; this.tempo = 0; this._schild(); this.mal(); } else this._lauf(); }
  geh(d) { this.zu_((this.platz + d + PLAETZE.length) % PLAETZE.length); }
  _schild() { const n = this.platz; if (n === this._n) return; this._n = zuletzt = n; const r = this.R[n]; this.name.textContent = r.name || ''; this.text.textContent = r.kurz || r.text || ''; this.los.setAttribute('aria-label', `${r.name} betreten`); this.los.classList.remove('neu'); void this.los.offsetWidth; this.los.classList.add('neu'); }
  /** Auf den Platz zugehen, dann öffnet sich der Raum mit demselben Platz aus der Nähe */
  async betritt() { if (this.geht) return; this.geht = true; const n = this.platz, r = this.R[n]; cancelAnimationFrame(this.uhr); this.uhr = 0; const b0 = this.blick, b1 = b0 + kurz((n * TAU) / PLAETZE.length - b0); this.zielV = r.hoch; if (!ruhig()) await new Promise((ja) => { const t0 = performance.now(), takt = (t) => { const k = Math.min(1, (t - t0) / 520), e = k * k * (3 - 2 * k); this.blick = b0 + (b1 - b0) * e; this.nah = 1 + 1.15 * e; this.mal(); k < 1 && this.wurzel.isConnected ? requestAnimationFrame(takt) : ja(); }; requestAnimationFrame(takt); }); try { await this.hinein(r.id); } finally { this.geht = false; this.nah = 1; this.zielV = (V0 + V1) / 2; this.blick = b1; this.mal(); } }
  schliesse() { this.zu = true; cancelAnimationFrame(this.uhr); this.beob.disconnect(); this.bilder = []; this.f.width = this.f.height = 0; }
}
