// Vom Verstehen zum Tun: Zu jeder Absicht, die verstand.js aus einem Satz liest, steht hier, was in der Welt geschieht.
//
// Jede Handlung bekommt die Schöpfung (index.js) und die Absicht und gibt eine Antwort zurück: { text } oder { text, tief }, oder null, wenn
// sie selbst schon geantwortet hat. Neue Absichten brauchen nur einen neuen Eintrag.

import { getLanguage, t } from '../../../ui/i18n.js';
import { auftrag } from '../bauhuette/auftrag.js';
import { HALB, STOFFE as BAUSTOFFE } from './masse.js';
import { WOERTER, halb, lebt, loese, name as dingName, pruefe } from './gedanke.js';
import { REZEPTE } from './wissen.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), fuell = (key, ...a) => a.reduce((s, x, i) => s.replaceAll(`{${i}}`, x), t(key)), eins = (L) => L[Math.floor(Math.random() * L.length)], l = () => (getLanguage() === 'de' ? 'de' : 'en');
/** Ist das ein gewöhnliches Bauwerk, das die Familie in der Bauhütte ohnehin entwirft? */
export const einfach = (d) => !!d.b && !d.an && !d.teil && !d.k && !d.aus && !(d.zahl > 1) && !d.schwebt && !d.dreht && !d.brennt && !d.text && (!d.st || BAUSTOFFE.includes(d.st)) && (d.gr || 1) <= 2.2 && (d.gr || 1) >= 0.4;
/** Fahrzeuge bewegen sich nur mit jemandem am Steuer. @returns {object|null} wie lebt() */
export function fahrbar(d0) { const d = loese(d0), R = REZEPTE[d.r]; if (!R?.faehrt || d.zahl > 1) return null; const g = d.gr || 1, H = halb({ ...d, an: undefined }), oben = { fahrrad: 1.0, teppich: 0.35, kutsche: 1.7, traktor: 1.7, schiff: 1.6, ballon: 0.9, ufo: 1.4, zug: 2.4, bus: 2.4, rakete: 6 }[d.r] ?? 1.15; return { art: R.fliegt && !(R.wasser && d.r === 'uboot') ? 'fliegt' : 'geht', v: R.faehrt * Math.sqrt(klemm(g, 0.3, 4)), hoch: 0, c: 'treu', reit: oben * g, gross: H > 3.2 ? 1 : 0, wasser: R.wasser ? 1 : 0, fahrzeug: 1, rollt: 1 }; }

/** Setzt einen Gedanken in die Welt: als Wesen, als Fahrzeug, als Teil des Wassers oder als Bauwerk. @returns {{ w?, b?, n }|null} */
export function setze(S, d, extra = {}, { still = false, wo = null } = {}) {
  const L = lebt(d), F = L ? null : fahrbar(d); if (L || F) {
    const n = klemm(d.zahl || 1, 1, 24), e = { ...d }; if (n > 1) { delete e.zahl; delete e.form; } const schar = L?.schwarm && n === 1 && !d.gr ? L.schwarm : 1, G = [], von = wo || S.platzFuer(e, L || F); for (let i = 0; i < Math.min(24, n * schar); i++) { const a = i * 2.399963, r = i ? (1.2 + halb(e) * 1.5) * Math.sqrt(i) : 0, w = S.wesen.erschaffe(e, von.x + Math.sin(a) * r, von.z + Math.cos(a) * r, { yaw: S.zumSpieler(von.x, von.z) + (i ? (Math.random() - 0.5) * 1.4 : 0) }); if (F) { w.l = F; w.modus = 'bleibt'; w.t = 1e9; } if (extra.starr) { w.modus = 'bleibt'; w.t = 1e9; } if (extra.tanzt) { w.modus = 'tanzt'; w.t = 1e9; } if (extra.schlaeft) { w.modus = 'bleibt'; w.t = 1e9; } if (extra.lieb) w.mut = 1; if (extra.wild) w.mut = 0.2; if (extra.name) w.ruf = extra.name; G.push(w); } S.letzt = { w: G[0].i }; return { w: G[0], n: G.length };
  }
  if (REZEPTE[d.r]?.wasserstelle && d.r === 'teich' && !d.an && !d.st) { const g = S.gewaesser(d); if (g) return { g, n: 1 }; }
  const b = S.bauh.ding({ d, W: wo ? S.platzAn(d, wo.x, wo.z) : null, sel: still ? 1 : 0 }); if (!b) return null; S.letzt = { b: b.i }; S.bauh.letzt = b.i; return { b, n: 1 };
}

export const TUN = {
  erschaffe(S, a, text, viele) {
    if (einfach(a.d) && !viele) { const A = auftrag(text, false); if (A.art === 'bau') { S.bauh._neu(A); return null; } A.art = 'bau'; A.was = a.d.b; S.bauh._neu({ art: 'bau', was: a.d.b, stoff: a.d.st || null, farbe: a.d.fa || null, gross: a.d.gr, stimmung: a.d.sm === 'grusel' ? 'grusel' : null }); return null; }
    const r = setze(S, a.d, a.extra || {}); if (!r) return { text: t(S.unten ? 'bhEKein' : 'bhKeinPlatz') }; S.geist?.merke(a.d, 0.5, 'wunsch'); const n = dingName(a.d)[l()], p = r.w || r.b || r.g; S.zeige(p.x, (r.w ? r.w.y + r.w.h * 1.6 : r.b ? r.b.y + Math.min(8, r.b.R + 1) : p.spiegel + 2), p.z); S.sound?.zeichen?.('neu'); return { text: fuell(viele ? 'schDaN' : r.w && !r.w.l.fahrzeug ? eins(['schDaL1', 'schDaL2', 'schDaL3']) : eins(['schDa1', 'schDa2', 'schDa3']), n) };
  },
  portal(S, a) {
    let z = a.ziel, W = null; if (z.art === 'welt') { W = S.welten.erfinde(S.weltWunsch(z)); z = { art: 'welt', i: W.i }; } if (z.art === 'ding') { const q = S.finde(z.was); z = q?.b ? { art: 'ding', i: q.b.i } : { art: 'ort' }; } if (S.unten && z.art === 'heim') z = { art: 'oben' }; const n = klemm(a.zahl || 1, 1, 5); let b = null; for (let i = 0; i < n; i++) b = S.portale.baue(i && z.art === 'welt' ? { art: 'welt', i: S.welten.erfinde({}).i } : z, { fa: a.fa }) || b; if (!b) return { text: t(S.unten ? 'bhEKein' : 'bhKeinPlatz') }; S.letzt = { b: b.i }; S.zeige(b.x, b.y + 5, b.z); return { text: fuell(W ? 'schWeltDa' : 'schTor1', W ? W.n[l()] : S.portale.name(z)) };
  },
  reise(S, a) { let z = a.ziel; if (z.art === 'welt') z = { art: 'welt', i: S.welten.erfinde(S.weltWunsch(z)).i }; if (z.art === 'ding') { const q = S.finde(z.was); if (!q?.b) return { text: t('schWoNix') }; z = { art: 'ding', i: q.b.i }; } if (S.unten && (z.art === 'heim' || z.art === 'ort')) z = { art: 'oben' }; setTimeout(() => S.portale.reise(z), 500); return { text: t('schReise') }; },
  welt(S, a) { return TUN.portal(S, { ziel: { art: 'welt', wunsch: a.wunsch, arten: a.arten, dinge: a.dinge } }); },
  ort(S, a) { S.bauer?.neuerOrt({ sm: a.sm }); return { text: t('schOrt') }; },
  wetter(S, a) { S.wetter.setze(a.was, a.stark); const k = { regen: 'regen', schnee: 'schnee', gewitter: 'sturm', sturm: 'sturm', nebel: 'nebel', klar: 'sonne', nordlicht: 'regenbogen', sternschnuppen: 'regenbogen' }[a.was] || 'wolken'; return { text: t(`schWetter_${k}`) }; },
  zeit(S, a) { S.wetter.uhr({ nacht: 23.5, morgen: 6.4, tag: 12.5, abend: 19.2 }[a.was] ?? 12); return { text: t('schZeit') }; },
  aufgabe(S, a) { return S.aufgabe(a); },
  musik(S, a) { const m = { ruhig: 'still', froh: 'froh', traurig: 'traurig', episch: 'feierlich', geheimnisvoll: 'verwunschen', grusel: 'grusel' }[a.was]; S.sound?.wunsch?.({ stimmung: a.was === 'still' ? null : m || 'schoen', dauer: 240 }); return { text: t(a.was === 'still' ? 'schMusikAus' : 'schMusik') }; },
  reiten(S, a) { const P = S.app.player.pos, w = S.wesen.L.filter((x) => x.l.reit && x.welt === S.welt && (!a.was || x.d.r === a.was || x.d.n === a.was)).sort((x, y) => Math.hypot(x.x - P.x, x.z - P.z) - Math.hypot(y.x - P.x, y.z - P.z))[0]; if (w && Math.hypot(w.x - P.x, w.z - P.z) < 90) { S.wesen.aufsteigen(w); return null; } const r = setze(S, { r: a.was && (lebt({ r: a.was })?.reit || fahrbar({ r: a.was })) ? a.was : eins(['pferd', 'drache', 'pegasus', 'greif']) }); if (!r?.w) return { text: t('schKeiner') }; r.w.modus = 'kommt'; return { text: fuell('schDaL1', dingName(r.w.d)[l()]) }; },
  befehl(S, a) { const w = S.wesen.befehl(a.was, a.wen); if (!w) return { text: t('schKeiner') }; return { text: fuell({ folgen: 'schFolgt', bleiben: 'schBleibt', gehen: 'schGeht' }[a.was] || 'schTanzt', S.wesen.ruf(w)) }; },
  aendere(S, a, text) { const q = S.gemeint(a.wer); if (!q) return null; return S.aendere(q, a.M, text); },
  verwandle(S, a) { const q = S.gemeint(a.wer); if (!q) return TUN.erschaffe(S, a, '', true); const alt = S.nameVon(q); S.ersetze(q, a.d, a.extra); return { text: fuell('schVerwandelt', alt, dingName(a.d)[l()]) }; },
  nenne(S, a) { const q = S.gemeint(null); if (!q) return { text: t('schKeiner') }; if (q.w) q.w.ruf = a.name; else q.b.n = { de: a.name, en: a.name }; return { text: fuell('schName', a.name) }; },
  weg(S, a) { if (a.alles) { S.spiel.karte(t('schWegAlles'), '', [[t('schWegNein'), () => S.spiel._redeZu()], [t('schWegJa'), () => { S.spiel._redeZu(); S.allesWeg(); }]]); return null; } const q = S.gemeint(a.was, true); if (!q) return { text: t('schWegNix') }; const n = S.nameVon(q); if (q.w) S.wesen.weg(q.w); else S.bauh._abtragen(q.b); return { text: fuell('schWeg', n) }; },
  wort(S, a) { const d = pruefe(a.d); if (!d) return { text: t('schUnklar') }; S.lerne(a.n, d); return { text: fuell('schGelernt', `${a.n}: ${dingName(d)[l()]}`) }; },
  wo(S, a) { const q = S.finde(a.was); if (!q) return { text: t('schWoNix') }; const p = q.p || q.b || q.w; S.zeige(p.x, (p.y || 0) + 5, p.z, 60); return { text: fuell('schWo', q.name || S.nameVon(q)) }; },
  frage() { return { text: t('schKann') }; },
  lob(S) { const q = S.gemeint(null); if (q) S.geist?.merke(q.w ? q.w.d : q.b.g.d || { b: q.b.was }, 1, 'lob'); return { text: t('schLob') }; },
  tadel(S) { const q = S.gemeint(null); if (q) S.geist?.merke(q.w ? q.w.d : q.b.g.d || { b: q.b.was }, -1, 'tadel'); return { text: t('schTadel') }; },
  tempo(S, a) { S.bauer?.tempo(a.mal); return { text: fuell('schTempo', t(a.mal > 1 ? 'schTempoS' : 'schTempoL')) }; },
  erfinde(S, a) { const d = S.geist?.erfinde(a.wort, a.eig) || pruefe({ r: 'golem', ...a.eig }); const r = setze(S, d, {}); if (!r) return { text: t('bhKeinPlatz') }; S.lerne(a.wort, d, true); const p = r.w || r.b; S.zeige(p.x, p.y + 5, p.z); return { text: fuell('schErfinde1', a.wort) }; },
};
export { HALB, WOERTER, fuell };
