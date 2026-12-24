#!/usr/bin/env node
// Prüft die Stufenlogik des Absturzschutzes (app/src/core/guard.js) ohne Browser:
//
//   node tools/test/guard.test.mjs
//
// Hintergrund: Bis Fassung 8 rechnete der Schutz mit engine.tierId. Telefon-„Hoch“ trägt dort die Kennung 'medium',
// also fiel ein iPhone bei einem einzigen Vorfall (Dauerlast, Kontextverlust, Abbruch) auf 'low' – ohne Menschen,
// Verkehr und Ausstattung – und blieb dort für immer. Seitdem zählen die Stufen wie im Menü (engine.level).
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const file = process.argv[2] || resolve(dirname(fileURLToPath(import.meta.url)), '../../app/src/core/guard.js');
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.document = { visibilityState: 'visible', addEventListener() {} };
globalThis.addEventListener = () => {};
const { CrashGuard, lowerTier, capTier } = await import(pathToFileURL(file).href);
let failed = 0, passed = 0;
const ok = (cond, name, detail = '') => { if (cond) passed++; else { failed++; console.log(`  ✗ ${name} ${detail}`); } };
const KEY = [...'12'].map((v) => `terra.guard.v${v}`);
const stored = () => { for (const k of KEY.slice().reverse()) if (mem.has(k)) return JSON.parse(mem.get(k)); return null; };
const seed = (s) => { mem.clear(); for (const k of KEY) mem.set(k, JSON.stringify(s)); };
const realNow = Date.now;
const DAY = 24 * 3600e3;

// 1. Dauerlast auf Telefon-„Hoch“: genau eine Stufe tiefer, dann noch eine
mem.clear();
let g = new CrashGuard(true); g.run('high');
ok(g.trouble('high') === 'medium', 'Last auf „Hoch“ → „Ausgewogen“', String(g.cap));
ok(g.limit('high') === 'medium' && g.limit('medium') === 'medium' && g.limit('low') === 'low', 'Deckel begrenzt nur nach oben');
ok(g.trouble('medium') === 'low', 'Last auf „Ausgewogen“ → „Sparsam“');
ok(g.trouble('low') === 'low', 'tiefer als „Sparsam“ geht es nicht');

// 2. Der Deckel übersteht einen Neustart …
g = new CrashGuard(true);
ok(g.cap === 'low' && !g.crashed, 'Deckel bleibt über den Neustart', JSON.stringify(stored()));
// … verfällt aber nach drei Tagen
Date.now = () => realNow() + 3.1 * DAY;
g = new CrashGuard(true);
ok(g.cap === null && g.limit('high') === 'high', 'Deckel verfällt nach drei Tagen', String(g.cap));
Date.now = realNow;

// 3. Abbruch unter Last auf Telefon-„Hoch“: beim nächsten Start „Ausgewogen“, nicht „Sparsam“
seed({ cap: null, capAt: 0, strikes: 0, alive: true, t: Date.now() - 60e3, since: Date.now() - 600e3, tier: 'high', stress: true, place: { lat: 1, lon: 2 } });
mem.delete(KEY[0]);
g = new CrashGuard(true);
ok(g.crashed && g.cap === 'medium', 'Abbruch unter Last auf „Hoch“ → „Ausgewogen“', `${g.crashed} ${g.cap}`);
ok(g.resume && g.resume.lat === 1, 'Wiedereinstieg am selben Ort');
// zweiter Abbruch, jetzt auf „Ausgewogen“ → „Sparsam“
seed({ ...stored(), alive: true, t: Date.now() - 60e3, since: Date.now() - 600e3, tier: 'medium', stress: true }); mem.delete(KEY[0]);
g = new CrashGuard(true);
ok(g.crashed && g.cap === 'low', 'zweiter Abbruch → „Sparsam“', `${g.crashed} ${g.cap}`);

// 4. Abbruch in Ruhe zählt erst beim zweiten Mal
seed({ cap: null, strikes: 0, alive: true, t: Date.now() - 60e3, since: Date.now() - 600e3, tier: 'high', stress: false }); mem.delete(KEY[0]);
g = new CrashGuard(true);
ok(!g.crashed && g.cap === null && stored().strikes === 1, 'erster Abbruch in Ruhe: nur vermerkt', JSON.stringify(stored()));

// 5. Altbestand aus Fassung 7/8 (Schlüssel v1, Deckel 'low' von Telefon-„Hoch“): gilt nicht mehr und wird entfernt
mem.clear(); mem.set(KEY[0], JSON.stringify({ cap: 'low', strikes: 0, alive: false, t: Date.now() - 3600e3, tier: 'low' }));
g = new CrashGuard(true);
ok(g.cap === null && g.limit('high') === 'high', 'alter Deckel (v1) gilt nicht mehr', String(g.cap));
ok(!mem.has(KEY[0]), 'alter Eintrag entfernt');

// 6. Wahl im Menü hebt den Deckel auf
g.trouble('high'); g.clear();
ok(g.cap === null && stored().cap === null, 'clear() hebt den Deckel auf');

// 7. Prüfmodus (aus): nichts wird gelesen oder geschrieben
mem.clear(); mem.set(KEY[1], JSON.stringify({ cap: 'low', capAt: Date.now() }));
g = new CrashGuard(false);
ok(g.cap === null && g.trouble('high') === 'medium' && JSON.parse(mem.get(KEY[1])).cap === 'low', 'abgeschaltet: liest und schreibt nicht');

ok(lowerTier('high') === 'medium' && lowerTier('medium') === 'low' && lowerTier('low') === 'low', 'lowerTier');
ok(capTier('high', 'medium') === 'medium' && capTier('low', 'medium') === 'low' && capTier('high', null) === 'high', 'capTier');
console.log(`Absturzschutz: ${passed} bestanden, ${failed} fehlgeschlagen`);
process.exit(failed ? 1 : 0);
