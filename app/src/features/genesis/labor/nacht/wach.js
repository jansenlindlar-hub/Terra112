// Hält den Bildschirm wach, solange GENESIS nachts forscht. Zuerst auf dem vorgesehenen Weg (Wake Lock). Gibt es den nicht, etwa weil TERRA ohne https vom eigenen Rechner kommt, läuft ein winziger stummer Film in einer Ecke: Solange ein Film läuft, sperrt sich das Telefon nicht.
// Der zweite Weg ist auf einem echten iPhone noch nicht geprüft; die Ansicht sagt, welcher gerade gilt.
export class Wachhalter {
  constructor() { this.s = null; this.v = null; this.wie = null; }
  get haelt() { return !!(this.s && !this.s.released) || !!(this.v && !this.v.paused); }
  async an() {
    if (this.s && !this.s.released) return; try { this.s = await navigator.wakeLock?.request?.('screen'); } catch { this.s = null; } if (this.s) { this.wie = 'sperre'; return; }
    try { if (!this.v) { const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true }); v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.src = new URL('../../../../../packs/nacht/wach.mp4', import.meta.url).href; Object.assign(v.style, { position: 'fixed', right: '0', bottom: '0', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none', zIndex: '1' }); document.body.append(v); this.v = v; } await this.v.play(); this.wie = 'film'; } catch { this.wie = null; }
  }
  aus() { this.s?.release?.().catch(() => {}); this.s = null; if (this.v) { this.v.pause(); this.v.remove(); this.v = null; } this.wie = null; }
}
