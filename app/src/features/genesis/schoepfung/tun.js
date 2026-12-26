// Vom Verstehen zum Tun: Zu jeder Absicht, die verstand.js aus einem Satz liest, steht hier, was in der Welt geschieht.
//
// Jede Handlung bekommt die Schöpfung (index.js) und die Absicht und gibt eine Antwort zurück: { text } oder { text, tief }, oder null, wenn
// sie selbst schon geantwortet hat. Neue Absichten brauchen nur einen neuen Eintrag.

import { getLanguage, t } from '../../../ui/i18n.js';
import { auftrag } from '../bauhuette/auftrag.js';
import { HALB, STOFFE as BAUSTOFFE } from './masse.js';
import { WOERTER, fahrbar, halb, lebt, name as dingName, pruefe } from './gedanke.js';
import { REZEPTE } from './wissen.js';
import { FARBEN } from './formen.js';
import { bachlauf, stelle } from './lage.js';
import { makeName } from '../../../evolve/library.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), fuell = (key, ...a) => a.reduce((s, x, i) => s.replaceAll(`{${i}}`, x), t(key)), eins = (L) => L[Math.floor(Math.random() * L.length)], l = () => (getLanguage() === 'de' ? 'de' : 'en');
/** Ist das ein gewöhnliches Bauwerk, das die Familie in der Bauhütte ohnehin entwirft? */
export const einfach = (d) => !!d.b && !d.an && !d.teil && !d.k && !d.aus && !(d.zahl > 1) && !d.schwebt && !d.dreht && !d.brennt && !d.text && (!d.st || BAUSTOFFE.includes(d.st)) && (d.gr || 1) <= 2.2 && (d.gr || 1) >= 0.4;

/** Setzt einen Gedanken in die Welt: als Wesen, als Fahrzeug, als Teil des Wassers oder als Bauwerk. @returns {{ w?, b?, n }|null} */
export function setze(S, d, extra = {}, { still = false, wo = null } = {}) {
  // Wo es hin soll, steht im Satz (absicht.js · lageAus), sonst wartet vielleicht jemand darauf
  if (extra.reit && lebt(d) && !lebt(d).reit) d = pruefe({ ...d, gr: Math.max(d.gr || 1, 1.25 / Math.max(0.1, (REZEPTE[d.r]?.leut ? 0.62 : 1) * (REZEPTE[d.r]?.h || 1))) }) || d;
  if (extra.lage && !S.unten) { const q = stelle(S, extra.lage, d); if (q?.an) { S.aendere(q.an, { an: [{ wo: q.an.w ? 'ruecken' : 'oben', d }] }, ''); const o = q.an.b || q.an.w; return q.an.b ? { b: o, n: 1, an: 1 } : { w: o, n: 1, an: 1 }; } if (q?.luft) { d = pruefe({ ...d, schwebt: 1 }) || d; } if (q) wo = q; }
  if (!wo && !still && !S.unten) wo = S.bauer?.wunschort?.(d) || null;
  const L = lebt(d), F = L ? null : fahrbar(d); if (L || F) {
    const n = klemm(d.zahl || 1, 1, 24), e = { ...d }; if (n > 1) { delete e.zahl; delete e.form; } const schar = L?.schwarm && n === 1 && !d.gr ? L.schwarm : 1, G = [], von = wo || S.platzFuer(e, L || F); for (let i = 0; i < Math.min(24, n * schar); i++) { const a = i * 2.399963, r = i ? (1.2 + halb(e) * 1.5) * Math.sqrt(i) : 0, w = S.wesen.erschaffe(e, von.x + Math.sin(a) * r, von.z + Math.cos(a) * r, { yaw: S.zumSpieler(von.x, von.z) + (i ? (Math.random() - 0.5) * 1.4 : 0) }); if (extra.starr) { w.modus = 'bleibt'; w.t = 1e9; } if (extra.tanzt) { w.modus = 'tanzt'; w.t = 1e9; } if (extra.schlaeft) { w.modus = 'bleibt'; w.t = 1e9; } if (extra.folgt) { w.modus = 'folgt'; w.mut = 1; } if (extra.lieb) w.mut = 1; if (extra.wild) w.mut = 0.2; if (extra.name) w.ruf = extra.name; else if (extra.wort) w.eigen = extra.wort; G.push(w); } S.letzt = { w: G[0].i }; return { w: G[0], n: G.length };
  }
  if (REZEPTE[d.r]?.wasserstelle && d.r === 'teich' && !d.an && !d.st) { const g = S.gewaesser(d, wo); if (g) return { g, n: 1 }; }
  const W = wo ? S.platzAn(d, wo.x, wo.z, wo.dreh ?? null) : null; if (W && wo.y !== undefined) W.y = wo.y; if (W && wo.luft) W.y += wo.luft * 0.35; const b = S.bauh.ding({ d, W, sel: still ? 1 : 0, name: extra.wort ? { de: extra.wort, en: extra.wort } : null }); if (!b) return null; S.letzt = { b: b.i }; S.bauh.letzt = b.i; return { b, n: 1 };
}

/** Eine kleine Geschichte aus dem, was es in dieser Welt wirklich gibt: Orte, Namen, was zuletzt gebaut wurde */
function maer(S, sm) { const de = l() === 'de', O = (S.bauer?.hier?.() || []).map((o) => o.n[l()]), W = S.wesen.L.filter((w) => w.welt === S.welt && w.eigen).map((w) => w.eigen), q = S.gemeint(null), ort = O.length ? eins(O) : S.spiel.place?.snap?.name || 'TERRA', wer = W.length ? eins(W) : de ? 'jemand, dessen Namen keiner mehr weiß' : 'someone whose name nobody remembers', ding = q ? S.nameVon(q) : de ? 'etwas' : 'something'; return fuell(eins(sm === 'grusel' ? ['schMaerG1', 'schMaerG2'] : ['schMaer1', 'schMaer2', 'schMaer3']), ort, wer, ding); }
/** Wer oder was dazugehört, verteilt sich ringsum: „ein Lagerfeuer mit Leuten“, „ein Friedhof mit Geistern“ */
function dabei(S, L, p, R) { let k = 0; const alt = S.letzt; for (const e of L) for (let i = 0; i < Math.min(9, e.zahl || 3); i++) { const { zahl, form, ...d0 } = e; void zahl; void form; const d = d0.r === 'mann' && !d0.fa ? { ...d0, r: ['mann', 'frau', 'kind', 'frau', 'mann'][i % 5] } : d0, L1 = lebt(d), nass = L1?.wasser || ['ente', 'schwan', 'gans', 'frosch'].includes(d.r), a = k++ * 2.399963 + 0.7, r = nass && p.spiegel !== undefined ? (p.r || 6) * 0.55 * Math.sqrt((k % 5) / 5 + 0.1) : R + 1.5 + 1.1 * Math.sqrt(k); if (L1) { const w = S.wesen.erschaffe(d, p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, { yaw: a + Math.PI }); w.hx = p.x; w.hz = p.z; } else setze(S, d, {}, { still: true, wo: { x: p.x + Math.sin(a) * (r + 2), z: p.z + Math.cos(a) * (r + 2) } }); } S.letzt = alt; }

export const TUN = {
  erschaffe(S, a, text, viele) {
    if (einfach(a.d) && !viele && !a.extra?.lage && !a.extra?.bei && !a.d.dach && !a.extra?.wort) { const A = auftrag(text, false); if (A.art !== 'bau') Object.assign(A, { art: 'bau', was: a.d.b, stoff: a.d.st || null, farbe: a.d.fa || null, gross: a.d.gr, stimmung: a.d.sm === 'grusel' ? 'grusel' : null }); if (S.bauh._neu(A) === 'bau') S.letzt = { b: S.bauh.letzt }; return null; }
    const r = setze(S, a.d, a.extra || {}); if (!r) return { text: t(S.unten ? 'bhEKein' : 'bhKeinPlatz') }; S.geist?.merke(a.d, 0.5, 'wunsch'); const n = a.extra?.wort || dingName(a.d)[l()], p = r.w || r.b || r.g; if (a.extra?.bei) dabei(S, a.extra.bei, p, r.b ? r.b.R : 3); S.zeige(p.x, (r.w ? r.w.y + r.w.h * 1.6 : r.b ? r.b.y + Math.min(8, r.b.R + 1) : p.spiegel + 2), p.z); S.sound?.zeichen?.('neu'); if (a.extra?.wort) return { text: fuell('schVerwandt', a.extra.wort, dingName({ ...a.d, gr: undefined, fa: undefined })[l()]) }; if (r.an) return { text: t('schGeaendert') }; return { text: fuell(viele ? 'schDaN' : r.w && !r.w.l.fahrzeug ? eins(['schDaL1', 'schDaL2', 'schDaL3']) : eins(['schDa1', 'schDa2', 'schDa3']), n) };
  },
  /** Beschrieben ist nur, was es können soll. Den Rest denkt sich GENESIS aus */
  erfindung(S, a) { S.erfindung(a); return { text: t('schErfDenkt') }; },
  portal(S, a) {
    let z = a.ziel, W = null; if (z.art === 'welt') { W = S.welten.erfinde(S.weltWunsch(z)); z = { art: 'welt', i: W.i }; } if (z.art === 'ding') { const q = S.finde(z.was); z = q?.b ? { art: 'ding', i: q.b.i } : { art: 'ort' }; } if (S.unten && z.art === 'heim') z = { art: 'oben' }; const n = klemm(a.zahl || 1, 1, 5); let b = null; for (let i = 0; i < n; i++) b = S.portale.baue(i && z.art === 'welt' ? { art: 'welt', i: S.welten.erfinde({}).i } : z, { fa: a.fa }) || b; if (!b) return { text: t(S.unten ? 'bhEKein' : 'bhKeinPlatz') }; S.letzt = { b: b.i }; S.zeige(b.x, b.y + 5, b.z); return { text: fuell(W ? 'schWeltDa' : 'schTor1', W ? W.n[l()] : S.portale.name(z)) };
  },
  reise(S, a) { let z = a.ziel; if (z.art === 'welt') z = { art: 'welt', i: S.welten.erfinde(S.weltWunsch(z)).i }; if (z.art === 'ding') { const q = S.finde(z.was); if (!q?.b) return { text: t('schWoNix') }; z = { art: 'ding', i: q.b.i }; } if (S.unten && (z.art === 'heim' || z.art === 'ort')) z = { art: 'oben' }; setTimeout(() => S.portale.reise(z), 500); return { text: t('schReise') }; },
  welt(S, a) { return TUN.portal(S, { ziel: { art: 'welt', wunsch: a.wunsch, arten: a.arten, dinge: a.dinge } }); },
  ort(S, a) { S.bauer?.neuerOrt({ sm: a.sm, plan: a.plan || null, mit: a.mit || null, dino: a.dino || 0 }); return { text: t(a.plan ? 'schOrtPlan' : 'schOrt') }; },
  wetter(S, a) { S.wetter.setze(a.was, a.stark); const k = { regen: 'regen', schnee: 'schnee', gewitter: 'sturm', sturm: 'sturm', nebel: 'nebel', klar: 'sonne', nordlicht: 'regenbogen', sternschnuppen: 'regenbogen' }[a.was] || 'wolken'; return { text: t(`schWetter_${k}`) }; },
  zeit(S, a) { if (a.was === 'halt' || a.was === 'lauf') { S.wetter.halt(a.was === 'halt'); return { text: t(a.was === 'halt' ? 'schZeitHalt' : 'schZeitLauf') }; } if (a.was === 'dunkler' || a.was === 'heller') { S.wetter.stufe(a.was === 'dunkler'); return { text: t(a.was === 'dunkler' ? 'schDunkler' : 'schHeller') }; } S.wetter.uhr({ nacht: 23.5, morgen: 6.4, tag: 12.5, abend: 19.2 }[a.was] ?? 12); return { text: t('schZeit') }; },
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
  erfinde(S, a) { const d = S.geist?.erfinde?.(a.wort, a.eig) || pruefe({ r: 'golem', ...a.eig }); const r = setze(S, d, {}); if (!r) return { text: t('bhKeinPlatz') }; S.lerne(a.wort, d, true); const p = r.w || r.b; S.zeige(p.x, p.y + 5, p.z); return { text: fuell('schErfinde1', a.wort) }; },
  /** Noch einmal dasselbe, so oft wie gewünscht */
  nochmal(S, a) { const q = S.gemeint(null); if (!q) return { text: t('schNochNix') }; const d = structuredClone(S.gedanke(q)), n = klemm(a.zahl || 1, 1, 12); delete d.zahl; delete d.form; if (a.fa) d.fa = a.fa; if (a.st) { d.st = a.st; if (!a.fa) delete d.fa; } if (a.mal) d.gr = klemm((d.gr || 1) * a.mal, 0.05, 24); let r = null; for (let i = 0; i < Math.min(n, 6); i++) r = setze(S, d, { }) || r; if (!r) return { text: t('bhKeinPlatz') }; const p = r.w || r.b || r.g; S.zeige(p.x, (p.y || 0) + 4, p.z); S.sound?.zeichen?.('neu'); return { text: t(n > 1 ? 'schNochmalN' : 'schNochmal') }; },
  /** Der letzte Schritt war nichts */
  zurueck(S) { return { text: t(S.nimmZurueck() ? 'schZurueck' : 'schZurueckNix') }; },
  himmel(S, a) { S.himmel(a.fa); return { text: t(a.fa ? 'schHimmel' : 'schHimmelAus') }; },
  /** Der Spieler selbst: größer, kleiner, schneller, leichter, in die Luft */
  ich(S, a) { if (a.was === 'fliegen') { const p = S.app.player; p.vel.y = 8; p.pos.y += 0.3; p._setMode('glide'); return { text: t('schIch_fliegen') }; } const R = S.wesen.ritt; if (R?.selbst && ['gross', 'klein', 'normal'].includes(a.was)) { if (a.was === 'normal') { S.wesen.absteigen(); return { text: t('schIch_normal') }; } S.aendere({ w: R.w }, { mal: a.was === 'gross' ? 1.7 : 0.6 }, ''); return { text: t(`schIch_${a.was}`) }; } S.koerper(a.was); return { text: t(`schIch_${a.was}`) }; },
  alles(S, a) { const n = S.alles(a); return { text: n ? fuell('schAlles', n) : t('schAllesNix') }; },
  versetze(S, a) { const q = S.gemeint(a.wer); if (!q) { const d = pruefe(REZEPTE[a.wer] ? { r: a.wer } : HALB[a.wer] ? { b: a.wer } : null); return d ? this.erschaffe(S, { art: 'erschaffe', d, extra: { lage: a.lage } }, '', false) : { text: t('schKeiner') }; } const r = S.versetze(q, a.lage); return { text: t(r ? 'schVersetzt' : 'schVersetztNicht') }; },
  freund(S, a) { const L = a.tier ? ['hund', 'katze', 'fuchs', 'hase', 'eule'] : ['kind', 'mann', 'frau', 'zwerg', 'fuchs', 'roboter', 'hund'], r = setze(S, a.d || { r: eins(L) }); if (!r?.w) return { text: t('schKeiner') }; const w = r.w, n = makeName(1 + Math.floor(Math.random() * 1e8), 2); w.ruf = n[0].toUpperCase() + n.slice(1); w.modus = 'folgt'; w.mut = 1; S.sound?.zeichen?.('neu'); return { text: fuell('schFreund', w.ruf) }; },
  kampf(S, a) { if (S.unten) return { text: t('bhEKein') }; const w = S.kampf.starte(a.d); return w ? null : { text: t('schKeiner') }; },
  /** Eine Maschine, die etwas hergibt oder das Wetter macht: Der Knopf daran wirkt (regeln.js · spende) */
  automat(S, a) { const d = pruefe({ r: a.traeger && REZEPTE[a.traeger] ? a.traeger : 'automat', ...(a.gibt ? { gibt: a.gibt } : {}), ...(a.wirkt ? { wirkt: a.wirkt } : {}) }), r = d && setze(S, d); if (!r) return { text: t('bhKeinPlatz') }; const p = r.b || r.w; S.zeige(p.x, p.y + 4, p.z); S.sound?.zeichen?.('neu'); return { text: a.gibt ? fuell('schAutomat', dingName({ ...a.gibt, zahl: undefined })[l()]) : t(`schAutomat_${['schnee', 'regen'].includes(a.wirkt) ? a.wirkt : 'wetter'}`) }; },
  bach(S, a) { if (S.unten) return { text: t('bhEKein') }; const B = bachlauf(S); if (!B || !S.neuerBach(B, a.breit)) return { text: t('schBachNicht') }; const m = B.P[Math.floor(B.P.length / 3)]; S.zeige(m[0], S.place.h(...m) + 2, m[1]); S.sound?.zeichen?.('neu'); return { text: t('schBach') }; },
  regnet(S, a) { S.regeln.lasseRegnen(a.d); return { text: t('schRegnet') }; },
  beben(S) { S.app.rig.shake?.(1.3); [0, 260, 700, 1300, 2100].forEach((w, i) => setTimeout(() => { S.app.rig.shake?.(1.1 - i * 0.18); S.spiel.K?.ton(34 + i * 3, 0.4, 1.6, 0.03); }, w)); const P = S.app.player.pos; for (const x of S.wesen.L) if (x.welt === S.welt && Math.hypot(x.x - P.x, x.z - P.z) < 70 && x.l.c !== 'unheimlich' && !x.rad) { x.modus = 'flieht'; x.t = 4; } return { text: t('schBeben') }; },
  /** Wer erschreckt werden will, wird erschreckt: Etwas steht hinter ihm */
  schreck(S) { const P = S.app.player.pos, be = S.app.rig.bearing; setTimeout(() => { if (!S.place) return; const w = S.wesen.erschaffe({ r: eins(['geist', 'skelett', 'sensenmann', 'zombie']) }, P.x - Math.sin(be) * 3.2, P.z + Math.cos(be) * 3.2, { yaw: Math.atan2(Math.sin(be), -Math.cos(be)) }); w.kurz = 1; w.modus = 'bleibt'; w.t = 1e9; S.spiel.K?.akkord(58, [0, 1, 6, 13], 0.3, 3); S.app.rig.shake?.(0.5); setTimeout(() => { if (S.wesen.L.includes(w)) S.wesen.weg(w); }, 16000); }, 2600 + 3200 * Math.random()); return { text: t('schSchreck') }; },
  /** „Ich will ein Drache sein“: Man ist es, bis man wieder man selbst sein will. Das eigene Bild wartet so lange */
  gestalt(S, a) { if (S.unten) return { text: t('schHierNicht') }; const P = S.app.player.pos, d0 = pruefe({ ...a.d, zahl: undefined }), h = (REZEPTE[d0?.r]?.h || 1) * (d0?.gr || 1), d = d0 && pruefe({ ...d0, gr: (d0.gr || 1) * (h > 7 ? 7 / h : h < 0.45 ? 0.45 / h : 1) }); if (!d || !lebt(d)) return { text: t('schUnklar') }; S.wesen.absteigen?.(); const w = S.wesen.erschaffe(d, P.x, P.z, {}); if (!w) return { text: t('schUnklar') }; w.kurz = 1; w.da = 0; S.wesen.aufsteigen(w, 1); return { text: fuell('schGestalt', S.nameVon({ w })) }; },
  geschichte(S, a) { S.spiel.erzaehle(maer(S, a.sm), a.sm === 'grusel' ? 'tief' : 'leise'); return null; },
  einfall(S, a) { if (a.sm === 'grusel') { S.bauer?.neuerOrt({ sm: 'grusel', plan: eins(['geisterstadt', 'hexe', 'steinkreis']) }); return { text: t('schOrt') }; } S.erfindung({ tut: [], von: [], form: null }); return { text: t('schErfDenkt') }; },
};
export { HALB, WOERTER, fahrbar, fuell };
