// Die Kalkküste im Menü: hinreisen, einmal messen, eine Viertelstunde messen. Lädt die Prüfszene erst, wenn jemand sie will.

import { extendStrings, getLanguage, t } from '../../../ui/i18n.js';

extendStrings({
  de: { pkTitel: 'Kalkküste', pkText: 'Eine feste Küste mit Burg, Steg und einer Schildkröte, die eine Stadt trägt. Hier sieht man am besten, was GENESIS kann.', pkHin: 'Hinreisen', pkMess: 'Messfahrt', pkDauer: 'Dauerlauf, 15 Minuten', pkLaeuft: 'Die Messfahrt läuft. Bitte nichts antippen.', pkMinute: 'Minute {0}: {1} Bilder je Sekunde', pkFertig: 'Messfahrt', pkKopie: 'Kopieren', pkKopiert: 'Kopiert.', pkZu: 'Schließen', pkAb: 'Die Messfahrt wurde abgebrochen.', pkMessText: 'Die Messfahrt dauert eine knappe Minute und zeigt danach Zahlen zu diesem Gerät. Der Dauerlauf zeigt, ob es warm und langsamer wird.' },
  en: { pkTitel: 'Chalk Coast', pkText: 'A fixed coast with a castle, a jetty and a turtle that carries a town. The best place to see what GENESIS can do.', pkHin: 'Travel there', pkMess: 'Benchmark', pkDauer: 'Endurance, 15 minutes', pkLaeuft: 'The benchmark is running. Please do not touch the screen.', pkMinute: 'Minute {0}: {1} frames per second', pkFertig: 'Benchmark', pkKopie: 'Copy', pkKopiert: 'Copied.', pkZu: 'Close', pkAb: 'The benchmark was cancelled.', pkMessText: 'The benchmark takes just under a minute and then shows numbers for this device. The endurance run shows whether it gets warm and slower.' },
});
const fuell = (k, ...x) => x.reduce((s, v, i) => s.replaceAll(`{${i}}`, v), t(k));

async function pruefung(spiel) { const g = spiel.gen; if (!g.pruefung) { const { Pruefung } = await import('./index.js'); g.pruefung = new Pruefung(spiel.app, g, new URLSearchParams()); } return g.pruefung; }
async function messe(spiel, minuten) {
  const P = await pruefung(spiel), { Messfahrt } = await import('./messfahrt.js'), M = (P.mess ||= new Messfahrt(P)); spiel.app.ui.menu.close?.(); spiel.sage(t('pkLaeuft'), 6000); if (navigator.wakeLock) navigator.wakeLock.request('screen').then((w) => { P.wach = w; }).catch(() => {}); const E = await M.starte({ minuten, sagt: (n, m) => spiel.sage(fuell('pkMinute', n, m.fps), 4000) }).catch((e) => { console.error('[genesis] Messfahrt', e); return null; }); P.wach?.release?.(); if (!E) { spiel.sage(t('pkAb'), 4000); return; }
  const x = Messfahrt.text(E, getLanguage() === 'de'); spiel.karte(t('pkFertig'), x, [[t('pkKopie'), () => { navigator.clipboard?.writeText(x).then(() => spiel.sage(t('pkKopiert'), 2500), () => {}); }], [t('pkZu'), () => spiel._redeZu()]]); const p = spiel.rede?.querySelector('p'); if (p) Object.assign(p.style, { whiteSpace: 'pre-line', fontSize: '12.5px', textAlign: 'left', maxHeight: '52vh', overflow: 'auto' });
}
/** Ein Abschnitt auf der Seite von GENESIS */
export function kuesteMenue(spiel, body, h) {
  const zu = () => spiel.app.ui.menu.close?.(), knopf = (k, f) => h('button', { class: 'ghost', type: 'button', text: t(k), onclick: f }); body.append(h('h3', { text: t('pkTitel') }), h('p', { class: 'muted', text: t('pkText') }), h('div', { class: 'sp-liste' }, h('div', {}, h('div', {}, t('pkTitel')), knopf('pkHin', async () => { zu(); const S = spiel.schoepf, { KUESTE } = await import('../region/kueste.js'); S.welten.hinein(S.welten.finde(KUESTE)); })), h('div', {}, h('div', {}, t('pkMess'), h('small', { text: t('pkMessText') })), knopf('pkMess', () => messe(spiel, 0))), h('div', {}, h('div', {}, ''), knopf('pkDauer', () => messe(spiel, 15)))));
}
