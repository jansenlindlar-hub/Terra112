// Ein eigener Prozess, der nichts kennt als die Bibliotheksdatei. Er baut GENESIS daraus auf, löst fremde Aufgaben und schreibt zu jeder auf, was er
// abgerufen hat: Anfrage, gewählte Kennung mit Fassung, Verwendung, Ergebnis, Folgeentscheidung.
//   node abruf.mjs <bibliothek.txt> <aufgaben.json> <ausgabe.json> [budget]     aufgaben: [{ id, aufgabe }], ohne verborgene Fälle
import fs from 'node:fs';
import { Kern } from '../../app/src/kern/kern.js';
import { verweis } from '../../app/src/kern/bibliothek.js';
import { benutzt, lesbar } from '../../app/src/kern/sprache.js';
import { Datei } from './datei.mjs';

const [, , datei, auf, aus, budget = '4e6', methode = ''] = process.argv, t0 = performance.now(), K = await Kern.oeffne({ ablage: new Datei(datei), budget: Number(budget), ...(methode ? { methode: JSON.parse(fs.readFileSync(methode, 'utf8')) } : {}) }), start = performance.now() - t0, L = JSON.parse(fs.readFileSync(auf, 'utf8')), O = [];
const z = K.G.zustand(); for (const q of L) { const { Genesis } = await import('../../app/src/kern/genesis.js'); const G = Genesis.aus(z, { methode: K.G.methode, budget: Number(budget) }), t = performance.now(), x = G.loese(q.aufgabe), da = x.ausdruck ? [...benutzt(x.ausdruck)] : []; O.push({ id: q.id, anfrage: `${q.aufgabe.typen.join(' ')} → ${q.aufgabe.aus}, ${q.aufgabe.beispiele.length} Beispiele`, bereit: G.spielt().length, gewaehlt: da.map((i) => { const e = K.bib.hole(`faehigkeit:${i}`); return { id: verweis(e), name: e.name, rechnetRichtig: e.stand.daten || null, inDerSuche: e.stand.suche || null, tut: e.zusatz?.lesbar }; }), ausdruck: x.ausdruck, lesbar: x.ausdruck ? lesbar(x.ausdruck, G.W) : null, wie: x.wie, schritte: x.schritte, ms: Number((performance.now() - t).toFixed(1)), folge: x.ausdruck ? (da.length ? 'mit Werkzeug gelöst, als Versuch abgelegt' : 'ohne Werkzeug gelöst') : `offen gelassen: ${x.grund}` }); }
fs.writeFileSync(aus, JSON.stringify({ pid: process.pid, startMs: Number(start.toFixed(1)), zahlen: K.bib.zahlen(), kennung: K.G.kennung(), antworten: O }));
