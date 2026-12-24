// Bewegungssteuerung: Neigen oder Umsehen mit dem Gerät selbst. Eine Zugabe – Finger, Stick und Leiste bleiben, wie sie sind.
//
//   Neigen    Das Telefon ist der Steuerknüppel: nach vorn kippen fliegt vorwärts, zur Seite kippen legt in die Kurve.
//   Umsehen   Das Telefon ist ein Fenster: Wohin man es dreht, dorthin schaut man.
//
// Beides wird in dieselben Eingaben übersetzt, die auch der Finger erzeugt (input/input.js). Darum funktioniert es überall –
// zu Fuß, im Flug, unter Wasser, im All und während einer Tour –, ohne dass etwas davon wissen muss.
// Als neutrale Haltung gilt, wie man das Gerät beim Einschalten hält; „Neu ausrichten“ setzt sie neu.

import { extendStrings, t } from '../../ui/i18n.js';
import { toast } from '../../ui/feedback.js';
import { clamp } from '../../core/math.js';
import { host } from '../../platform/host.js';

extendStrings({
  de: {
    motion: 'Mit dem Gerät steuern', motion_off: 'Aus', motion_tilt: 'Neigen', motion_look: 'Umsehen', motionReset: 'Neu ausrichten', motionTiltInfo: 'Nach vorn kippen: vorwärts. Zur Seite kippen: Kurve. Steigen und sinken weiter mit der Leiste.', motionLookInfo: 'Das Telefon ist ein Fenster: Dreh es, und dein Blick dreht mit. Funktioniert auch während einer Tour.',
    motionDenied: 'Der Zugriff auf die Bewegungssensoren wurde abgelehnt. Schließe TERRA ganz und öffne es neu, dann wird noch einmal gefragt.', motionNone: 'Dieses Gerät meldet keine Bewegungsdaten.', motionReady: 'Ausgerichtet. Diese Haltung ist jetzt die Mitte.',
    motionHere: 'In der Claude-App liefert die Vorschau keine Bewegungsdaten. In Safari oder Chrome geöffnet, funktionieren Neigen und Umsehen.', motionAsk: 'Erlaube den Zugriff auf Bewegung. Danach lädt die Seite einmal neu.',
  },
  en: {
    motion: 'Steer with the device', motion_off: 'Off', motion_tilt: 'Tilt', motion_look: 'Look around', motionReset: 'Realign', motionTiltInfo: 'Tip forward to move. Tip sideways to turn. Climb and descend with the rail as before.', motionLookInfo: 'The phone is a window: turn it and your view turns too. Works during journeys as well.',
    motionDenied: 'Access to the motion sensors was declined. Close TERRA completely and open it again to be asked once more.', motionNone: 'This device reports no motion data.', motionReady: 'Aligned. This position is now the centre.',
    motionHere: 'Inside the Claude app the preview receives no motion data. Opened in Safari or Chrome, tilt and look around work.', motionAsk: 'Allow access to motion. The page then reloads once.',
  },
});

const RAD = Math.PI / 180, DEAD = 3.5 * RAD, FULL = 20 * RAD, TURN = 1.15;      // tote Zone, voller Ausschlag, Drehrate (rad/s)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Lage des Geräts → wohin seine Rückseite zeigt: { yaw, pitch, roll } in Radiant. Unabhängig davon, ob hoch oder quer gehalten.
 * alpha, beta, gamma wie im Ereignis (Grad), screen: Drehung des Bildschirms (Grad).
 */
export function pose(alpha, beta, gamma, screen = 0) {
  const a = alpha * RAD, b = beta * RAD, g = gamma * RAD, s = screen * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  // Achsen des Geräts in Weltkoordinaten (Ost, Nord, oben): x nach rechts, y zur Oberkante, z aus dem Bildschirm heraus
  const X = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], Y = [-sa * cb, ca * cb, sb], Z = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg];
  const cs = Math.cos(s), ss = Math.sin(s), R = [0, 1, 2].map((i) => X[i] * cs - Y[i] * ss), U = [0, 1, 2].map((i) => X[i] * ss + Y[i] * cs), F = Z.map((v) => -v);
  // Liegt das Gerät fast flach, zeigt seine Rückseite senkrecht nach unten – dann gilt die Oberkante als Richtung
  const flat = Math.abs(F[2]), k = clamp((flat - 0.86) / 0.1, 0, 1), dx = F[0] * (1 - k) + U[0] * k * Math.sign(-F[2] || 1), dy = F[1] * (1 - k) + U[1] * k * Math.sign(-F[2] || 1);
  return { yaw: Math.atan2(dx, dy), pitch: Math.asin(clamp(F[2], -1, 1)), roll: Math.asin(clamp(-R[2], -1, 1)) };
}

export class Motion {
  constructor(app) {
    this.app = app; this.mode = 'off'; this.live = false; this.gate = host.embedded ? null : 'granted'; this.now = null; this.zero = null; this.last = null; this.turn = 0; this.push = 0; this._seen = 0;
    this._on = (e) => { if (e.beta === null && e.gamma === null) return; const s = globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0; this.now = pose(e.alpha || 0, e.beta || 0, e.gamma || 0, s); this._seen = performance.now(); };
  }

  get available() { return typeof DeviceOrientationEvent !== 'undefined' && matchMedia('(pointer: coarse)').matches; }
  /** Schaut man gerade durch das Gerät? Dann holt eine Tour den Blick nicht zurück. */
  get looking() { return this.live && this.mode === 'look'; }

  /** Einschalten geht nur aus einem Tipp heraus – iOS fragt dann um Erlaubnis. */
  async set(mode, quiet = false) {
    this.mode = mode; this.app.settings.motion = mode; this.app.saveSettings(); this.zero = this.last = null; this.turn = this.push = 0; this._chip();
    if (mode === 'off') { removeEventListener('deviceorientation', this._on); this.live = false; return true; }
    try {
      // Eingebettet als Claude-Artefakt fragt zuerst die Einbettung (nach dem Erlauben lädt sie die Seite neu). Der Stand ist
      // schon bekannt (install), denn iOS verlangt seine eigene Frage unmittelbar nach dem Tipp – da ist keine Zeit zum Warten.
      if (host.embedded && this.gate !== 'granted') {
        if (!this.perm || this.gate === 'unavailable') throw new Error('here');
        if (!quiet) toast(t('motionAsk'), 6000); await this.perm.request(['motion']); this.gate = await this.perm.state?.('motion'); if (this.gate !== 'granted') throw new Error('denied');
      }
      const E = globalThis.DeviceOrientationEvent?.requestPermission ? DeviceOrientationEvent : globalThis.DeviceMotionEvent?.requestPermission ? DeviceMotionEvent : null;
      if (E && (await E.requestPermission()) !== 'granted') throw new Error('denied');
    } catch (err) { this.mode = 'off'; if (!quiet) { this.app.settings.motion = 'off'; this.app.saveSettings(); toast(t(err?.message === 'here' ? 'motionHere' : 'motionDenied'), 7500); } this._chip(); return false; }
    addEventListener('deviceorientation', this._on); this.live = true; const asked = performance.now();
    if (!quiet) setTimeout(() => { if (this.live && this._seen < asked) { toast(t('motionNone'), 5000); this.set('off', true); } }, 1800);
    this._chip(); return true;
  }

  reset(say = true) { this.zero = this.last = null; if (say) toast(t('motionReady'), 2600); }

  /** Jedes Bild, bevor die App die Eingaben liest. */
  update(dt) {
    const I = this.app.input; I.tilt = null; if (!this.live || !this.now || (I.mode !== 'world' && I.mode !== 'tour')) { this.last = null; return; }
    const p = this.now; this.zero = this.zero || { pitch: p.pitch, roll: p.roll };
    if (this.mode === 'look') {
      if (this.last) {
        // geglättet, damit das Zittern der Hand nicht ins Bild kommt; umgerechnet in das, was der Finger liefern würde
        const k = 1 - Math.exp(-dt * 16), dy = wrap(p.yaw - this.last.yaw) * k, dp = (p.pitch - this.last.pitch) * k; this.last.yaw += dy; this.last.pitch += dp;
        if (Math.abs(dy) < 0.35 && Math.abs(dp) < 0.35) { if (Math.abs(dy) > 1e-4) I._look.x += dy / 0.0052; if (Math.abs(dp) > 1e-4) I._look.y -= dp / 0.0042; }
      } else this.last = { yaw: p.yaw, pitch: p.pitch };
      return;
    }
    if (I.mode !== 'world') return;
    const axis = (v) => { const a = Math.abs(v); return a < DEAD ? 0 : Math.sign(v) * Math.min(1, (a - DEAD) / (FULL - DEAD)) ** 1.35; }, k = 1 - Math.exp(-dt * 7);
    this.turn += (axis(p.roll - this.zero.roll) - this.turn) * k; this.push += (axis(this.zero.pitch - p.pitch) - this.push) * k;
    if (Math.abs(this.turn) > 0.002) I._look.x += (this.turn * TURN * dt) / 0.0052; if (Math.abs(this.push) > 0.02) I.tilt = { x: 0, y: this.push };
  }

  /** Kleiner Hinweis in der Anzeige, solange es an ist: ein Tipp richtet neu aus. */
  _chip() { const c = this.chip; if (!c) return; c.hidden = this.mode === 'off'; c.textContent = `${t(`motion_${this.mode}`)} · ${t('motionReset')}`; }

  /** Abschnitt im Menü (ui/menu.js ruft das für jede Erweiterung). */
  menu(body, { h, seg }) {
    if (!this.available) return;
    if (host.embedded && this.gate === 'unavailable') { body.append(h('h3', { text: t('motion') }), h('p', { class: 'muted', text: t('motionHere') })); return; }
    const info = h('p', { class: 'muted' }), paint = () => { info.textContent = this.mode === 'off' ? '' : t(this.mode === 'tilt' ? 'motionTiltInfo' : 'motionLookInfo'); };
    body.append(seg(t('motion'), [['off', t('motion_off')], ['tilt', t('motion_tilt')], ['look', t('motion_look')]], this.mode, (v) => { this.set(v).then(paint); }), info); paint();
  }
}

export async function install(app) {
  const m = new Motion(app), chip = document.createElement('button'); chip.type = 'button'; chip.className = 'motion-chip'; chip.id = 'motion-chip'; chip.hidden = true; chip.addEventListener('click', () => m.reset()); m.chip = chip;
  document.querySelector('#hud .place')?.append(chip);
  const css = document.createElement('style'); css.textContent = '.motion-chip{margin-top:9px;padding:6px 12px;border-radius:999px;font-size:12.5px;background:var(--glass);border:1px solid var(--line);pointer-events:auto}.motion-chip[hidden]{display:none!important}'; document.head.append(css);
  const step = app.step.bind(app); app.step = (dt) => { m.update(dt); step(dt); };
  if (host.embedded) host.capability('permissions').then(async (p) => { m.perm = p; m.gate = p ? await p.state?.('motion') : 'unavailable'; }).catch(() => { m.gate = 'unavailable'; });
  // Die Erlaubnis gilt nur für diese Sitzung: beim ersten Tipp still wieder einholen, wenn es an war
  const was = app.settings.motion; if (was && was !== 'off' && m.available) addEventListener('click', () => { if (m.mode === 'off') m.set(was, true); }, { once: true });
  return m;
}
