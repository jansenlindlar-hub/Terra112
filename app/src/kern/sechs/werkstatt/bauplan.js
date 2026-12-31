// Die gemeinsame Schnittstelle der Maschinenwerkstatt: Auftrag, Bauplan, Messverlauf, Zustand, Kosten. Alles sind gewöhnliche Daten (JSON). Aus demselben Bauplan rechnen der schnelle Simulator (simulator.js), der
// unabhängige Prüfer (pruefer.js), die selbst geschriebenen Prüfwerkzeuge und die 3D-Ansicht.
//
//   Auftrag   { art: 'hub' | 'fahrt', masse, hoehe (Weg in m), hubzeit, haltezeit, neigung: Anteil des Gewichts, der gegen die Bewegung zieht (1 senkrecht), roll: Rollreibung, toleranz: { hoehe, tempo, ueber } }
//   Bauplan   { strang: [[Teil, Zahlen…], …], dazu: [[Teil, Zahlen…], …], steuerung: { … } }
//             strang läuft vom Motor zur Last. Anschlussregel: Ein Teil passt nur an eines, dessen Ausgang seinem Eingang gleicht (dreh: Drehung, zug: gerade Bewegung)
//
// Von mir: die Teile mit ihren örtlichen Eigenschaften und die Anschlussregeln. Welche Teile in welcher Reihenfolge mit welchen Zahlen zusammenkommen, steht hier nirgends.
export const G = 9.81, MOTOR = Object.freeze({ moment: 1.8, drehzahl: 30, traegheit: 2e-4, reibung: 0.18 });
const R3 = (x) => Math.round(x * 1000) / 1000;
/** ein/aus: Art des Anschlusses · f: Weg am Ausgang je Weg am Eingang · eta: Wirkungsgrad · J: Trägheit am Eingang · zahlen: erlaubte Werte je freier Zahl · seil: kann nur ziehen */
export const TEILE = Object.freeze({
  getriebe: { ein: 'dreh', aus: 'dreh', zahlen: [[1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]], f: (i) => 1 / i, eta: () => 0.96, J: (i) => 2e-5 * (1 + i), text: (i) => `Zahnradpaar ${i}:1` },
  schnecke: { ein: 'dreh', aus: 'dreh', zahlen: [[10, 15, 20, 30, 40]], f: (i) => 1 / i, eta: () => 0.45, J: () => 3e-5, sperrt: 1, text: (i) => `Schneckengetriebe ${i}:1` },
  trommel: { ein: 'dreh', aus: 'zug', zahlen: [[0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08, 0.1]], f: (r) => r, eta: () => 0.98, J: (r) => 0.5 * 40 * r ** 3, seil: 1, text: (r) => `Seiltrommel ${R3(r * 100)} cm` },
  treibscheibe: { ein: 'dreh', aus: 'zug', zahlen: [[0.03, 0.05, 0.08, 0.1]], f: (r) => r, eta: () => 0.98, J: (r) => 0.5 * 30 * r ** 3, seil: 1, reibt: 1, text: (r) => `Treibscheibe ${R3(r * 100)} cm` },
  ritzel: { ein: 'dreh', aus: 'zug', zahlen: [[0.02, 0.03, 0.04, 0.05]], f: (r) => r, eta: () => 0.95, J: () => 4e-5, text: (r) => `Ritzel mit Zahnstange ${R3(r * 100)} cm` },
  spindel: { ein: 'dreh', aus: 'zug', zahlen: [[0.005, 0.01, 0.02, 0.04]], f: (s) => s / (2 * Math.PI), eta: (s) => (s < 0.015 ? 0.35 : 0.6), J: () => 6e-5, sperrt: (s) => s < 0.015, text: (s) => `Gewindespindel ${R3(s * 1000)} mm` },
  rad: { ein: 'dreh', aus: 'roll', zahlen: [[0.03, 0.05, 0.08, 0.1, 0.15]], f: (r) => r, eta: () => 0.97, J: (r) => 0.5 * 60 * r ** 3, rollt: 1, text: (r) => `Antriebsrad ${R3(r * 100)} cm` },
  rolle: { ein: 'zug', aus: 'zug', zahlen: [], f: () => 0.5, eta: () => 0.97, J: () => 0, masse: 0.3, text: () => 'lose Rolle' },
  // Anbauten
  bremse: { an: 1, zahlen: [[1, 2, 4]], text: (m) => `Haltebremse ${m} Nm` }, sperrklinke: { an: 1, zahlen: [], text: () => 'Sperrklinke' }, gegengewicht: { an: 1, zahlen: [[2, 3, 4, 5, 6, 7, 8]], text: (m) => `Gegengewicht ${m} kg` },
  feder: { an: 1, zahlen: [[100, 200, 500, 1000, 2000, 4000], [0.05, 0.1, 0.2, 0.4]], text: (k, x) => `Hubfeder ${k} N/m, ${R3(x * 100)} cm gespannt` }, schwungrad: { an: 1, zahlen: [[0.001, 0.005, 0.02]], text: (J) => `Schwungrad ${J} kg m²` },
});
export const STEUERUNG = Object.freeze({ bahn: ['rampe', 'kosinus', 'ziel'], fahrzeit: [0.6, 0.7, 0.8, 0.9, 1], kp: [5, 20, 60, 150, 400, 1000], kd: [0, 2, 8, 30, 100], ki: [0, 20, 100], vor: [0, 1], bremszeit: [0, 1] });
/** Womit darf die Last am Ende verbunden sein? */
export const ENDE = Object.freeze({ hub: ['zug'], fahrt: ['zug', 'roll'], schwenk: ['zug'] });
export const AUFTRAG8 = Object.freeze({ art: 'hub', neigung: 1, roll: 0, masse: 8, hoehe: 1, hubzeit: 5, haltezeit: 2, toleranz: Object.freeze({ hoehe: 0.01, tempo: 0.01, ueber: 0.02 }) });
/** Prüft die Anschlüsse. @returns {string | null} Grund, warum das kein Bauplan ist */
export function pruefeBauplan(P, A = AUFTRAG8) {
  if (!P || !Array.isArray(P.strang) || !Array.isArray(P.dazu)) return 'Form'; let art = 'dreh'; if (P.strang.length > 7) return 'zu lang'; for (const [n, ...z] of P.strang) { const T = TEILE[n]; if (!T || T.an) return `Teil ${n} gehört nicht in den Strang`; if (T.ein !== art) return `${n} passt nicht an ${art === 'dreh' ? 'eine Drehung' : 'eine gerade Bewegung'}`; if (z.length !== T.zahlen.length || z.some((x) => !(x > 0 && Number.isFinite(x)))) return `Zahlen von ${n}`; art = T.aus; } if (!ENDE[A.art].includes(art)) return art === 'dreh' ? 'Die Last hängt an nichts, das zieht' : 'Ein Rad kann keine Last heben'; const an = new Set(); for (const [n, ...z] of P.dazu) { const T = TEILE[n]; if (!T?.an) return `Anbau ${n}`; if (an.has(n)) return `${n} doppelt`; an.add(n); if (z.length !== T.zahlen.length || z.some((x) => !(x > 0 && Number.isFinite(x)))) return `Zahlen von ${n}`; } if (P.strang.some((x) => x[0] === 'treibscheibe') && !an.has('gegengewicht')) return 'Eine Treibscheibe ohne Gegengewicht hat keinen Halt'; return null;
}
/** Was der Bauplan mechanisch bedeutet, bezogen auf die Motorwelle. ueb: Meter Last je Radiant Motor */
export function kennwerte(P) {
  let ueb = 1, eta = 1, J = MOTOR.traegheit, seil = false, sperrt = false, trommel = null, masse = 0, nachTrommel = 1; for (const [n, ...z] of P.strang) { const T = TEILE[n]; J += T.J(...z) * ueb * ueb; if (T.masse) masse = (masse + T.masse) * 1; ueb *= T.f(...z); eta *= T.eta(...z); if (T.aus !== 'dreh' && T.ein === 'dreh') { trommel = { art: n, ueb }; nachTrommel = 1; } else if (T.ein === 'zug') nachTrommel *= T.f(...z); if (T.seil) seil = true; if (typeof T.sperrt === 'function' ? T.sperrt(...z) : T.sperrt) sperrt = true; }
  const an = Object.fromEntries(P.dazu.map(([n, ...z]) => [n, z])); if (an.schwungrad) J += an.schwungrad[0]; return { ueb, eta, J, seil, sperrt, trommel, haken: 0.4 + masse, nachTrommel, an, gg: an.gegengewicht ? an.gegengewicht[0] : 0, uebGG: trommel ? trommel.ueb : ueb };
}
export const teiltext = ([n, ...z]) => TEILE[n].text(...z);
export const bauplantext = (P) => `Motor → ${P.strang.map(teiltext).join(' → ')} → Last${P.dazu.length ? ` · dazu ${P.dazu.map(teiltext).join(', ')}` : ''} · Steuerung ${steuertext(P.steuerung)}`;
export const steuertext = (s) => `${{ rampe: 'gleichmäßige Fahrt', kosinus: 'sanfte Bahn', ziel: 'direkt aufs Ziel' }[s.bahn]} in ${Math.round(s.fahrzeit * 100)} % der Zeit, Regler ${s.kp}/${s.kd}/${s.ki}${s.vor ? ', Gewicht vorgesteuert' : ''}${s.bremszeit ? ', Bremse nach der Fahrt' : ''}`;
/** Schreibweise ohne Rücksicht auf die Reihenfolge der Anbauten; gleiche Maschinen haben denselben Namen */
export const kennung = (P) => JSON.stringify([P.strang, P.dazu.slice().sort((a, b) => (a[0] < b[0] ? -1 : 1)), Object.keys(STEUERUNG).map((k) => P.steuerung[k])]);
/** Sollbahn: [Höhe, Tempo, Beschleunigung] zur Zeit t */
export function bahn(A, S, t) { const T = A.hubzeit * S.fahrzeit, h = A.hoehe; if (S.bahn === 'ziel') return [h, 0, 0]; if (t >= T) return [h, 0, 0]; if (S.bahn === 'kosinus') { const w = Math.PI / T; return [(h * (1 - Math.cos(w * t))) / 2, (h * w * Math.sin(w * t)) / 2, (h * w * w * Math.cos(w * t)) / 2]; } const ta = 0.2 * T, v = h / (T - ta), a = v / ta; if (t < ta) return [(a * t * t) / 2, a * t, a]; if (t < T - ta) return [v * (t - ta / 2), v, 0]; const r = T - t; return [h - (a * r * r) / 2, a * r, -a]; }
