// Gesichtspunkte aus einem Bild, nur auf dem Gerät. Der Erkenner (MediaPipe Face Mesh, Apache-2.0) läuft in einer eigenen verborgenen Seite; sie wird danach samt ihrem Speicher geschlossen.
import { datei, verzeichnis } from '../pakete/pakete.js';
const ART = { js: 'text/javascript', wasm: 'application/wasm', data: 'application/octet-stream', binarypb: 'application/octet-stream' };
export class Erkenner {
  async oeffne() {
    const p = (await verzeichnis()).pakete.gesicht, U = (this.urls = {}); for (const [n] of p.dateien) U[n] = URL.createObjectURL(new Blob([await datei('gesicht', n)], { type: ART[n.split('.').pop()] }));
    const f = (this.rahmen = document.createElement('iframe')); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; Object.assign(f.style, { position: 'fixed', left: '-10px', top: '0', width: '2px', height: '2px', opacity: '0', border: '0', pointerEvents: 'none' }); f.srcdoc = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body></body></html>'; await new Promise((ja) => { f.onload = ja; document.body.append(f); }); const w = f.contentWindow, d = w.document;
    await new Promise((ja, nein) => { const s = d.createElement('script'); s.src = U['face_mesh.js']; s.onload = ja; s.onerror = () => nein(new Error('Der Erkenner ließ sich nicht starten')); d.head.append(s); }); if (!w.FaceMesh) throw new Error('Der Erkenner ließ sich nicht starten');
    const F = (this.F = new w.FaceMesh({ locateFile: (n) => { const k = n.split('/').pop(); if (!U[k]) throw new Error(`Dieses Gerät braucht eine Datei, die nicht mitgeliefert ist: ${k}`); return U[k]; } })); F.setOptions({ staticImageMode: true, maxNumFaces: 2, refineLandmarks: true, minDetectionConfidence: 0.4 }); F.onResults((r) => this._ja?.(r)); await this._frist(F.initialize(), 40000, 'Der Erkenner antwortet nicht'); return this;
  }
  _frist(p, ms, text) { let u; return Promise.race([p, new Promise((_, nein) => { u = setTimeout(() => nein(new Error(text)), ms); })]).finally(() => clearTimeout(u)); }
  /** @param {HTMLCanvasElement} bild  @returns {{ w, h, p: [[x, y, z]] in Bildpunkten, gesichter: Anzahl } | null} x mal Breite, y mal Höhe: Hochformat bleibt Hochformat */
  async finde(bild) { const c = this.rahmen.contentDocument.createElement('canvas'); c.width = bild.width; c.height = bild.height; c.getContext('2d').drawImage(bild, 0, 0); const r = await this._frist(new Promise((ja, nein) => { this._ja = ja; Promise.resolve(this.F.send({ image: c })).catch(nein); }), 30000, 'Die Erkennung hat zu lange gebraucht'); c.width = c.height = 0; const A = r.multiFaceLandmarks || []; if (!A.length) return null; const gross = (L) => Math.hypot(L[454].x - L[234].x, L[454].y - L[234].y), L = [...A].sort((a, b) => gross(b) - gross(a))[0], w = bild.width, h = bild.height; return { w, h, gesichter: A.length, p: Array.from(L, (q) => [q.x * w, q.y * h, q.z * w]) }; }
  schliesse() { try { this.F?.close?.(); } catch { /* schon zu */ } this.rahmen?.remove(); this.rahmen = this.F = null; for (const u of Object.values(this.urls || {})) URL.revokeObjectURL(u); }
}
/** Ein Erkenner für mehrere Bilder nacheinander, danach wieder geschlossen */
export async function mitErkenner(tu) { const e = new Erkenner(); try { await e.oeffne(); return await tu(e); } finally { e.schliesse(); } }
