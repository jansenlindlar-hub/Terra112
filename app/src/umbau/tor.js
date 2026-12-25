// Der Türsteher: Was darf GENESIS am Quelltext ändern? Er liest nur, er misst nicht.
//
// Nicht zum Erbgut gehören: der Startcode und der Weg zurück, der Schalter „Aus“, Zurücksetzen, der Tresor für die Daten des
// Nutzers, der Schiedsrichter (sonst könnte er sich seine Noten selbst schreiben), die Familie (wie viele Geister es geben kann
// und dass alle nur in dieser App leben) – und alles, was hier im Ordner liegt und darüber wacht. In allen übrigen Modulen sind Funktionen gesperrt, die ins Netz gehen, dauerhaft speichern, die Adresse
// der Seite ändern oder Fäden starten. Geänderter Text darf außerdem keinen Namen enthalten, der nicht schon in diesem
// Modul stand (dazu ein paar harmlose aus der Mathematik). So kann er nichts erreichen, was dort nicht vorgesehen war.

import { read, walk } from './baum.js';

/** Module, die nie verändert werden (Pfad ab der Wurzel der App) */
export const FEST = [
  /^vendor\//, /^src\/umbau\/(?!griffe\.js$)/, /^src\/main\.js$/, /^src\/core\/(store|guard)\.js$/, /^src\/config\.js$/,
  /^src\/evolve\/(index|worker|dream|memory|immune|ancestors|selftest|familie|hirn_start|schoenheit_daten)\.js$/, /^src\/features\/(evolve|genesis)\/(index|strings)\.js$/, /^src\/ui\/i18n\.js$/, /strings\.js$/,
  // Was für immer bleiben soll, und der Weg, es zu sichern und zurückzuholen (die Seite, der Maler und der Sammler dort bleiben offen)
  /^src\/bibliothek\/(arten|lager|faden|dienst|bibliothek|sicherung|texte)\.js$/, /^src\/evolve\/(bibliothek|erinnerung)\.js$/, /^src\/core\/guard\.js$/,
  // Der Auftakt vor allem anderen, die Stimmen (Modelle und Wortlisten) und alle Texte, in denen steht, wovor gewarnt und wonach gefragt wird: Blitze, ab 18
  /^src\/auftakt\//, /^src\/stimme\//, /^src\/features\/genesis\/(auftakt|spiel_texte)\.js$/, /^src\/features\/genesis\/unten\/(tiefe|worte)\.js$/, /^src\/platform\/host\.js$/, /^assets\//,
];
export const locked = (path) => !/^src\/.+\.js$/.test(path) || FEST.some((r) => r.test(path));

/**
 * Module, in denen Tatsachen stehen: Messwerte, Bahnen, Maße, Orte. Die App darf kaputtgehen, aber sie soll nichts Falsches als
 * Messwert ausgeben. Freie Änderungen gibt es hier deshalb nicht; erlaubt bliebe nur, was nachweislich dasselbe ergibt.
 */
export const wahr = (path) => /^src\/(live|geo|features\/(live|imagery))\/|^src\/cosmos\/(bodies|ephemeris|moons|orientation)\.js$|^src\/world\/(weather|storm)\.js$/.test(path);

// Überall gesperrt, auch als Eigenschaft: Netz, Speicher, Fäden, Seitenadresse, Zugriff auf das Innere der Sprache, die Schalter
const SPERR = new Set(['fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'RTCPeerConnection', 'BroadcastChannel', 'Worker', 'SharedWorker', 'importScripts', 'indexedDB', 'localStorage', 'sessionStorage', 'caches', 'serviceWorker', 'sendBeacon', 'cookie', 'store', 'eval', 'constructor', '__proto__', 'prototype', 'setPrototypeOf', 'defineProperty', 'postMessage', 'terminate', 'setEnabled', 'setWriting', 'evolution', '__umbau', '__terra', 'globalThis', 'window', 'saveSettings']);
// Nur gesperrt, wenn das Fenster gemeint ist – `el.top` oder `mesh.parent` sind etwas anderes
const FENSTER = new Set(['location', 'history', 'open', 'close', 'parent', 'top', 'opener', 'self', 'Function', 'navigator', 'print', 'alert']);
const FREI = new Set(['Math', 'sqrt', 'abs', 'min', 'max', 'floor', 'ceil', 'round', 'length', 'ha', 'hb', 'hc', 't0', 't1', 'true', 'false']);
const FN = /Function/, name = (n) => (n.type === 'Identifier' || n.type === 'PrivateIdentifier' ? n.name : n.type === 'Literal' && typeof n.value === 'string' ? n.value : null);
/** Namen, die das Modul selbst einführt */
function own(tree) { const S = new Set(), id = (n) => { if (!n) return; if (n.type === 'Identifier') S.add(n.name); else if (n.type === 'ObjectPattern') n.properties.forEach((p) => id(p.value || p.argument)); else if (n.type === 'ArrayPattern') n.elements.forEach(id); else if (n.type === 'AssignmentPattern') id(n.left); else if (n.type === 'RestElement') id(n.argument); }; walk(tree, (n) => { if (n.type === 'VariableDeclarator') id(n.id); if (FN.test(n.type)) { id(n.id); n.params.forEach(id); } if (n.type === 'ClassDeclaration') id(n.id); if (/^Import.*Specifier$/.test(n.type)) id(n.local); if (n.type === 'CatchClause') id(n.param); }); return S; }
/** Trifft dieser Knoten etwas Gesperrtes? */
const hot = (n, p, k, mine) => { const x = name(n); if (x === null) return false; if (SPERR.has(x)) return true; return n.type === 'Identifier' && FENSTER.has(x) && !mine.has(x) && !(p && ((p.type === 'MemberExpression' && k === 'property' && !p.computed) || ((p.type === 'Property' || p.type === 'MethodDefinition' || p.type === 'PropertyDefinition') && k === 'key'))); };

/** Gesperrte Abschnitte eines Moduls: jede Funktion (äußerste zuerst), in der ein gesperrter Name vorkommt, und jede Zeile auf Modulebene damit */
export function zones(text) {
  const Z = [], tree = read(text), mine = own(tree); walk(tree, (n, p, k, path) => { if (hot(n, p, k, mine) || n.type === 'ImportExpression' || n.type === 'WithStatement' || (n.type === 'Literal' && typeof n.value === 'string' && /^(https?|wss?|blob|data):/.test(n.value))) { const f = path.find((q) => FN.test(q.type)) || path[1] || n; Z.push([f.start, f.end]); } });
  Z.sort((a, b) => a[0] - b[0]); const out = []; for (const z of Z) { const l = out[out.length - 1]; if (l && z[0] <= l[1]) l[1] = Math.max(l[1], z[1]); else out.push(z.slice()); } return out;
}
/** Für griffe.survey: Ist dieser Knoten offen für Änderungen? */
export function opener(text) { const Z = zones(text); return (n) => !Z.some(([a, b]) => n.start < b && a < n.end && !(n.start <= a && n.end >= b && n.type === 'Program')); }

/** Texte zählen nicht als neu, wenn sich nur Kommazahlen (Schattenprogramme) oder Farben unterscheiden */
const bare = (x) => (/^#[0-9a-f]{6}$/i.test(x) ? '#farbe' : x.replace(/(?<![\w.])\d+\.\d+(?![\w.])/g, '1.0'));
/**
 * Prüft einen geänderten Text gegen sein Original. @returns {string|null} Grund der Ablehnung
 */
export function reject(path, old, neu) {
  if (locked(path)) return 'gehört nicht zum Erbgut';
  let a, b; try { a = read(old); b = read(neu); } catch (e) { return `unlesbar: ${String(e.message).slice(0, 60)}`; }
  const names = (t) => { const S = new Set(); walk(t, (n) => { const x = name(n); if (x !== null) S.add(bare(x)); if (n.type === 'TemplateElement') S.add(`\`${bare(n.value.raw)}`); }); return S; }, A = names(a), B = names(b); for (const x of B) if (!A.has(x) && !FREI.has(x) && !/^[ai]\d+$/.test(x)) return `neuer Name: ${x.slice(0, 40)}`;
  const count = (t) => { let c = 0; const mine = own(t); walk(t, (n, p, k) => { if (hot(n, p, k, mine)) c++; }); return c; }; if (count(a) !== count(b)) return 'gesperrte Stelle berührt';
  const mod = (t, s) => t.body.filter((n) => /^(Import|Export)/.test(n.type)).map((n) => (n.type === 'ImportDeclaration' || n.source ? s.slice(n.start, n.end) : n.type + (n.declaration?.id?.name || n.declaration?.declarations?.map((d) => d.id.name).join() || ''))).join('|'); if (mod(a, old) !== mod(b, neu)) return 'Ein- oder Ausfuhr verändert';
  const Z = zones(old).map(([p, q]) => old.slice(p, q)), Y = zones(neu).map(([p, q]) => neu.slice(p, q)); if (Z.length !== Y.length || Z.some((z, i) => z !== Y[i])) return 'gesperrte Stelle berührt';
  return null;
}
