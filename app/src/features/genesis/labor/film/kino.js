// Kinoregeln für Bild und Ton, übersetzt in TERRAs eigenen Bildweg: Brennweiten statt Zoom, Schärfe auf dem, der zählt, Licht mit Richtung, weiche Kamerabewegung, Ton, der dem Bild vorauseilt.
/** Seitenverhältnis des Filmbilds */
export const BREIT = 2.39;
/** Brennweite je Einstellung in Millimetern Kleinbild: weit für Orte, normal für Gespräche, lang für Gesichter */
export const LINSE = { weit: 26, natur: 24, fern: 35, jagd: 28, zwei: 40, schulter: 58, nah: 75, gross: 85, zuhoerer: 85, detail: 90, versteckt: 100, rueckblende: 50, abgang: 40 };
/** Filmbild auf dieser Leinwand: quer im Kinoformat, hochkant ein höherer Ausschnitt, damit Gesichter nicht winzig werden. @returns {{ b, h, halb }} halb: halbe Bildbreite auf dem Film in Millimetern */
export function rahmen(b, h) { const quer = b / h > 1.15, a = quer ? BREIT : 0.86, w = Math.min(b, h * a); return { b: w, h: w / a, halb: quer ? 18 : 11.5 }; }
/** Senkrechter Bildwinkel der ganzen Leinwand in Grad */
export function bildwinkel(mm, b, h) { const r = rahmen(b, h); return (2 * Math.atan((r.halb / mm) * (h / r.b)) * 180) / Math.PI; }
/** Abstand, damit ein Mensch bei dieser Brennweite so groß im Bild steht wie vorher: Die Regie denkt in Metern bei etwa 40 mm */
export const abstand = (typ, m) => m * Math.max(1, Math.min(2.1, (LINSE[typ] || 40) / 44));
/** Handkamera aus zwei Schwingungen: langsames Wiegen und feines Zittern (Bogenmaß) */
export function hand(t, staerke = 1) { const g = Math.PI / 180, a = 0.15 * g, b = 0.03 * g; return { yaw: staerke * (a * Math.sin(t * 2 * Math.PI * 0.2) + b * Math.sin(t * 2 * Math.PI * 1.5 + 0.7)), pitch: staerke * (a * 0.8 * Math.sin(t * 2 * Math.PI * 0.17 + 1.9) + b * Math.sin(t * 2 * Math.PI * 1.37 + 2.4)), roll: staerke * 0.3 * a * Math.sin(t * 2 * Math.PI * 0.13 + 4) }; }
/** Farbe und Filmanmutung je Stimmung; wird über das normale Bild von TERRA gelegt */
export function look(s, nacht = 0) { const warm = { heiter: 1, weit: 0.6, traurig: -0.25, erinnerung: 1.2, dunkel: -0.8, spannung: -0.7 }[s] ?? 0.2; return { vignette: 0.34, grain: 0.03, sat: 0.96 - 0.06 * Math.max(0, -warm), contrast: 1.055, halation: 0.16 + 0.1 * nacht, bloomPlus: 0.02, tint: [1 + 0.035 * warm, 1, 1 - 0.045 * warm], schatten: [-0.006, 0.001, 0.012 + 0.004 * nacht] }; }
/**
 * Licht am Set, für jede Einstellung neu: Das Führungslicht kommt schräg von vorn, von der Seite, auf der auch in der Szene Licht ist; das Kantenlicht von hinten löst die Figur vom Grund.
 * Tags warm und weich, abends und nachts Lampenlicht gegen blaues Mondlicht; je gespannter die Szene, desto weniger Aufhellung bleibt im Schatten.
 * @param {number} gier Blickrichtung der Kamera, seite −1 | 1, tag 0…1 (Sonnenstärke), spannung 0…1 @returns Richtungen und Farben für figur/licht.js
 */
export function setlicht({ gier, seite, tag, abend, spannung, nah }) { const v = [Math.sin(gier), 0, -Math.cos(gier)], q = [-v[2], 0, v[0]], a = (0.75 + 0.45 * spannung) * seite, F = [-v[0] * Math.cos(a) + q[0] * Math.sin(a), 0.42 + 0.12 * nah, -v[2] * Math.cos(a) + q[2] * Math.sin(a)], K = [v[0] * 0.8 - q[0] * 0.75 * seite, 0.55, v[2] * 0.8 - q[2] * 0.75 * seite], nacht = 1 - tag, w = [1, 0.62 + 0.3 * tag, 0.32 + 0.52 * tag * (1 - 0.4 * abend)], k = [0.62, 0.78, 1], s = (0.75 + 1.25 * tag) * (0.55 + 0.45 * nah) * (1 - 0.25 * spannung), e = (0.5 + 1.1 * tag) * (0.8 + 0.5 * spannung); void nacht; return { fuehr: F, fuehrF: w.map((x) => x * s), kante: K, kanteF: k.map((x) => x * e) }; }
/** Prüfliste vor der Freigabe eines Drehplans. @returns {{ gut, L: [[Regel, erfüllt, Wert]] }} */
export function pruefliste(E) {
  const n = E.length || 1, zeilen = E.filter((e) => e.zeile !== undefined && e.spricht), nahe = E.filter((e) => ['nah', 'gross', 'zuhoerer', 'detail'].includes(e.typ)).length, vorn = E.filter((e) => e.vorn || e.typ === 'schulter').length, L = [], dazu = (t, ok, w) => L.push([t, ok, w]); let achse = 0, sprung = 0, lang = 0, reaktion = 0; for (let i = 1; i < E.length; i++) { const a = E[i - 1], b = E[i]; if (a.s === b.s && Math.sign(a.nach[1]) !== Math.sign(b.von[1]) && !['natur', 'detail'].includes(b.typ)) achse++; if (a.s === b.s && a.typ === b.typ && a.blick === b.blick) sprung++; } for (const e of zeilen) { if (e.dauer > 4.6) lang++; if (E.some((x) => x.weiter === e.zeile && x.s === e.s && x.typ === 'zuhoerer')) reaktion++; }
  dazu('Vordergrund im Bild', vorn / n >= 0.3, `${Math.round((100 * vorn) / n)} %`); dazu('Nahe Einstellungen', nahe / n >= 0.25, `${Math.round((100 * nahe) / n)} %`); dazu('Handlungsachse gehalten', achse <= 1, `${achse} Sprünge`); dazu('Kein gleicher Bildausschnitt hintereinander', sprung <= n * 0.12, `${sprung}`); dazu('Lange Sätze zeigen den Zuhörer', lang === 0 || reaktion > 0, `${reaktion}`); dazu('Jede Szene beginnt mit einem Überblick oder Detail', E.filter((e) => e.erste).every((e) => ['weit', 'fern', 'natur', 'zwei', 'jagd', 'versteckt', 'detail', 'rueckblende', 'nah', 'gross'].includes(e.typ)), ''); return { gut: L.every((x) => x[1]), L };
}
