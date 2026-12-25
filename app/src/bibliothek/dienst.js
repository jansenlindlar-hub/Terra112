// Was das Lager für andere tut, unter einem Namen je Dienst – derselbe Weg, ob im eigenen Faden (faden.js) oder ohne (bibliothek.js).

import { pruefeDatei, davor, sichere, stelleWieder, zurueck } from './sicherung.js';

const DIENSTE = new Set(['open', 'lege', 'hole', 'seite', 'nummer', 'verwandte', 'zufall', 'auswahl', 'herz', 'sonst', 'stand', 'leer', 'welt', 'ort', 'nachtrag', 'uebernimm', 'raeume']);
export async function dienst(lager, tu, a, weit, idb) {
  weit ||= () => {};
  if (tu === 'sichere') return sichere(lager, { idb, kopf: a[0], weit }); if (tu === 'pruefeDatei') return (await pruefeDatei(a[0], { weit })).bericht; if (tu === 'stelleWieder') return stelleWieder(lager, a[0], { idb, weit }); if (tu === 'zurueck') return zurueck(lager, { idb }); if (tu === 'davor') return davor(lager);
  if (!DIENSTE.has(tu)) throw new Error(`unbekannt: ${tu}`); const r = await lager[tu](...a); return tu === 'open' ? lager.kurz() : r;
}
