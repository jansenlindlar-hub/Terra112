// Hinweise und Aufschriften, die davon abhängen, wer da unterwegs ist: Ein Mensch zündet sein Jetpack, ein Wesen hebt aus eigener
// Kraft ab und schwimmt durch die Luft. Die Oberfläche (ui/hud.js) fragt immer nach denselben Schlüsseln; solange die eigene Figur
// ein Wesen ist, steht dahinter dieser Wortlaut. Danach gilt wieder der alte.

import { extendStrings, getLanguage, t } from '../ui/i18n.js';
import { bus } from '../core/events.js';

const WESEN = {
  de: {
    openWing: 'Abheben',
    hintRail: 'Die Höhenleiste rechts nach oben schieben: Du hebst ab und schwimmst durch die Luft.',
    hintFly: 'Loslassen heißt schweben. Stick: gleiten. Am Anschlag wirst du schnell.',
    hintWater: 'Über Wasser trägst du dich selbst. Zieh die Leiste nach unten, dann tauchst du.',
    hintMoveDesktop: 'W A S D: gehen. Ziehen: umsehen. Leertaste: springen, in der Luft abheben. E und Q: steigen und sinken.',
  },
  en: {
    openWing: 'Lift off',
    hintRail: 'Slide the altitude rail on the right upward: you lift off and swim through the air.',
    hintFly: 'Let go to hover. Stick to glide. Push it all the way to go fast.',
    hintWater: 'Over water you carry yourself. Pull the rail down to dive.',
    hintMoveDesktop: 'W A S D to walk. Drag to look. Space to jump, and to lift off in mid-air. E and Q to rise and sink.',
  },
};
const alt = {}; let wesen = false;       // der verdrängte Wortlaut, je Sprache

function setze() {
  const l = getLanguage(); if (wesen) { if (alt[l] || !WESEN[l]) return; alt[l] = Object.fromEntries(Object.keys(WESEN[l]).map((k) => [k, t(k)])); extendStrings({ [l]: WESEN[l] }); return; }
  for (const k of Object.keys(alt)) { extendStrings({ [k]: alt[k] }); delete alt[k]; }
}
/** Einmal beim Start: hört auf die Gestalt der eigenen Figur und auf die Sprache */
export function hinweise() { bus.on('gestalt', (g) => { wesen = !!g.wesen; setze(); }); bus.on('lang', setze); }
