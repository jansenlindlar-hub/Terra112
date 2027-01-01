// Der Zaun: wie lange die Grafikkarte an einem Bild rechnet.
//
// Der Abstand zweier Bilder verrät nur, ob es gereicht hat, nicht, wie viel noch frei ist, und nicht, ob die Grafikkarte oder der Hauptfaden zu langsam war.
// Darum steht ab und zu hinter dem letzten Befehl eines Bilds ein Zaun (fenceSync). Zwischen zwei Bildern sieht TERRA nach, wann er fällt. Gemessen wird also vom
// Abschicken bis zum letzten Bildpunkt: etwas mehr, als die Karte wirklich braucht, nie weniger. Safari kennt keine genauere Uhr für die Grafik.

// Nachsehen kostet in Safari eine Rückfrage beim Grafikprozess. Darum selten: gut alle zwei Sekunden, im halben Takt (wo es um die Rückkehr zu 60 geht) dreimal je Sekunde
const SELTEN = 2300, OFT = 330;

export class Zaun {
  /** @param {WebGL2RenderingContext} gl */
  constructor(gl) { this.gl = gl; this.ms = null; this.s = null; this.zahl = 0; this.vor = 0; this.kanal = new MessageChannel(); this.kanal.port1.onmessage = () => this._sieh(); }

  /** Nach dem letzten Befehl eines Bilds aufrufen. @param {boolean} halb  TERRA zeichnet gerade nur jedes zweite Bild */
  bild(halb = false) {
    const jetzt = performance.now(); if (this.s || jetzt - this.vor < (halb ? OFT : SELTEN) || document.hidden) return; this.vor = jetzt; const gl = this.gl; if (gl.isContextLost()) return;
    this.s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!this.s) return; gl.flush(); this.t = this.letzt = performance.now(); setTimeout(() => this._sieh(), 2);
  }

  _sieh() {
    const s = this.s, gl = this.gl; if (!s) return; if (gl.isContextLost()) { this.s = null; return; }
    const jetzt = performance.now(), luecke = jetzt - this.letzt, d = jetzt - this.t; this.letzt = jetzt;
    if (gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) {
      gl.deleteSync(s); this.s = null;
      // Lag zwischen zwei Blicken ein ganzes Stück anderer Arbeit, ist der Zaun irgendwann darin gefallen: Dann gilt die Mitte
      const ms = luecke > 3 ? d - luecke / 2 : d; this.zahl++; this.ms = this.ms === null ? ms : this.ms + (ms - this.ms) * 0.3; return;
    }
    if (d > 400) { gl.deleteSync(s); this.s = null; return; }
    if (d < 40) this.kanal.port2.postMessage(0); else setTimeout(() => this._sieh(), 4);
  }
}
