// Das Wegbuch: Was der Spieler wirklich tut, entscheidet, welche Regel für ihn gilt.
//
//   1  Aufschreiben   Zehnmal je Sekunde Ort und Blick, solange Bauwerke in der Nähe sind. Nach einer Minute ist ein Abschnitt fertig. Aufgehoben wird immer nur der laufende
//   2  Nachspielen    Derselbe Abschnitt auf Kopien (nachspiel.js), einmal wie bis Fassung 0.14 und einmal mit jeder Fassung der Regel, in kleinen Stücken zwischen den Bildern
//   3  Zählen         Je Fassung: wie viel weniger es gestört hätte, gemittelt über die Abschnitte. Mehr wird nicht behalten, keine Wege, keine Orte
//   4  Umdenken       Ist eine andere Fassung deutlich besser als die geltende (mehr als zwei Standardfehler, wenigstens fünf Abschnitte), gilt ab jetzt sie. Ist die geltende
//                     schlechter als gar keine, gilt wieder das bisherige Verfahren
//   5  Behalten       Der Stand liegt in zwei Fächern neben den Spielständen; nach einem Neustart geht es damit weiter
//   6  Forschen       Seit GENESIS III+: Stört die geltende Regel auf einem Abschnitt noch deutlich, geht er an das Forschungsnetz (forschungsnetz.js). Was dort gefunden wird, ist hier nur ein
//                     Vorschlag mit einem Geltungsbereich. Er wird auf späteren Abschnitten dieser Art mitgerechnet, ohne etwas zu bewirken, und gilt erst nach demselben Maßstab wie unter 4.
//                     Verliert er später seinen Vorteil, gilt von selbst wieder die Regel davor. Das Urteil geht als Brief an die Welt zurück, die ihn gefunden hat
//
// Unter Last ruht das Nachspielen. ?kern=aus und der Ausschalter der Stelle schalten alles ab, das Vergessen löscht nur dieses Buch. Das Forschen lässt sich allein abschalten und zurücksetzen.

import { FREIGABEN } from '../../../kern/freigaben.js';
import { baueMerkregel, merkregel, probiere } from '../../../kern/einsatz.js';
import { entpacke, packe } from '../../../kern/zustand.js';
import { DT, Gang, SCHIRM, mitRegel } from './nachspiel.js';
import { Forschungsnetz, abstand, lageText, lageVon } from './forschungsnetz.js';
import { Werkbank } from './werkbank.js';

const ORT = 'bauhuette.voraus', LANG = 60, MIND = 5, STUECK = 1.6 /* ms je Bild */, FACH = 'terra.voraus.';
/**
 * Die Fassungen, zwischen denen der Weg des Spielers entscheidet: die geltende Regel mit verschiedenen Grenzen und die anderen, die GENESIS für besondere Lagen gefunden hat. Jede davon war in
 * ihrer Lage nachweislich besser. Welche Lage die eines Spielers ist, zeigt nur sein Weg. Neue Regeln erfindet das Spiel hier nicht, das bleibt im Labor
 */
const NICHTS = { regel: ['minus', 0, 1], merker: null }, HOECHST = 6 /* so viele eigene Regeln stehen höchstens zur Prüfung */, BEREICH = 0.45, leer = () => ({ n: 0, d: 0, dq: 0, s: 0, letzte: [], schlecht: null });
export function fassungen(e) { const O = { wie: e }; if (e && !e.schnell) O['nur in Bewegung'] = { langsam: NICHTS, schnell: e, ab: 0.3, ...(e.haelt ? { haelt: 1 } : {}) }; else if (e?.schnell && e.ab < 3) O['auch im Stehen'] = e.schnell; else if (e?.schnell) { for (const ab of [6, 9, 13, 18, 24]) if (ab !== e.ab) O[`ab ${ab}`] = { ...e, ab }; O.nurLangsam = e.langsam; O.nurSchnell = e.schnell; } for (const a of e?.andere || []) O[a.name] = a.regel; if (e?.davor) O.davor = e.davor; /* die vorige bewährte Fassung */ return O; }

export class Wegbuch {
  /** speicher: { getItem, setItem, removeItem } wie localStorage; fehlt er, gilt alles nur bis zum Schließen */
  constructor({ speicher = null, lernt = true, forscht = false, welten = null } = {}) { this.speicher = speicher; this.lernt = lernt; this.forscht = forscht; this.welten = welten; this.forschung = null; this.wege = new Map(); this.P = []; this.B = null; this.arbeit = null; this.letzter = -1e9; this.S = this._leer(); this.protokoll = []; this._lade(); }
  _leer() { return { v: 1, nr: 0, gilt: 'wie', E: {}, abschnitte: 0, seit: null, eigene: [], zaehler: 0, frueher: [] }; }
  _lade() { if (!this.speicher) return; let best = null; for (const i of [0, 1]) { let z = null; try { const t = this.speicher.getItem(FACH + i); z = t && entpacke(t); if (z) z.S = JSON.parse(z.teile.stand); } catch { z = null; } if (z?.S?.v === 1 && (!best || z.nr > best.nr)) best = z; } if (best) { this.S = { ...this._leer(), ...best.S, nr: best.nr }; /* Eine neue Freigabe beginnt mit leerer Erfahrung: Was die vorige Regel auf diesen Wegen brachte, sagt nichts über die neue */ const id = FREIGABEN[ORT]?.id || null; if ((this.S.fuer ?? null) !== id) Object.assign(this.S, { E: {}, gilt: 'wie', seit: null }); } this.S.fuer = FREIGABEN[ORT]?.id || null; this._gelte(); }
  /** Immer ins ältere Fach: Bricht es ab, gilt das andere weiter */
  sichere() { if (!this.speicher) return false; const nr = this.S.nr + 1; try { this.speicher.setItem(FACH + (nr % 2), packe(nr, { stand: JSON.stringify({ ...this.S, nr }) })); this.S.nr = nr; return true; } catch { return false; /* kein Platz: weiter mit dem letzten Stand */ } }
  /** Setzt die geltende Fassung ein: eine eigene, wenn sie sich bewährt hat und zu der Art passt, wie der Spieler sich gerade bewegt, sonst die beste mitgelieferte */
  _gelte() {
    const e = FREIGABEN[ORT]?.regel; if (!e || FREIGABEN[ORT].stand !== 'erprobt') return; const F = fassungen(e), zurueck = !!(this.S.zurueck && F.davor), x = !zurueck && this.forscht && this.lage ? this.S.eigene.filter((y) => y.stand === 'bestätigt' && abstand(y.gilt, this.lage) < BEREICH).sort((p, q) => abstand(p.gilt, this.lage) - abstand(q.gilt, this.lage))[0] : null; this.aktiv = zurueck ? 'davor' : x ? x.name : this.S.gilt; if (this.aktiv === this.gesetzt) return; this.gesetzt = this.aktiv;
    if (zurueck) probiere(ORT, F.davor, `regel:${ORT}@davor`); else if (x) probiere(ORT, x.regel, `regel:${ORT}@${x.name}`); else if (this.S.gilt === 'keine') probiere(ORT, false); else if (this.S.gilt === 'wie' || !F[this.S.gilt]) probiere(ORT, null); else probiere(ORT, F[this.S.gilt], `regel:${ORT}@${this.S.gilt}`);
  }
  vergiss() { this.S = this._leer(); this.P.length = 0; this.arbeit = null; this.protokoll.length = 0; if (this.speicher) for (const i of [0, 1]) try { this.speicher.removeItem(FACH + i); } catch { /* dann eben nicht */ } probiere(ORT, null); this.gesetzt = null; }
  /** Von Hand zurück zur vorigen bewährten Fassung oder wieder zur neuen. Gilt über das Schließen hinaus, bis jemand es ändert; Lernen und Wegbuch laufen unabhängig davon weiter */
  nimmZurueck(an = true) { this.S.zurueck = !!an; this.gesetzt = null; this._gelte(); this.sichere(); return this.aktiv; }
  /** Einmal je Bild. L: Bauwerke in der Nähe [{ i, was, R, x, z }] */
  nimm(uhr, x, z, blick, L, engine, langsam) {
    if (!this.lernt || !L.length) { this.P.length = 0; return; } const k = L.map((b) => b.i).join(); if (k !== this.k || uhr < this.letzter) { this.k = k; this.P.length = 0; this.letzter = uhr - DT; } while (uhr - this.letzter >= DT - 1e-6) { this.letzter += DT; this.P.push([x, z, blick]); if (this.P.length > 1) { const [a, b] = this.P.at(-2); if (Math.hypot(a - x, b - z) > 12) { this.P.length = 0; break; } } } if (this.forscht && this.S.eigene.length && this.P.length >= 100 && this.P.length % 20 === 0) { const l = lageVon(this.P, Math.max(0, this.P.length - 200), this.P.length); this.lage = this.lage ? this.lage.map((v, i) => 0.5 * v + 0.5 * l[i]) : l; this._gelte(); } if (this.P.length * DT < LANG) return;
    if (!this.arbeit) { const c = engine.camera; this.arbeit = { o: { B: L.map((b, i) => ({ i, was: b.was, R: b.R, x: b.x, z: b.z })), P: this.P.slice(), H: SCHIRM(c.aspect), fov: c.fov || 60, breite: c.aspect || 1, langsam }, offen: null, gut: {} }; } this.P.length = 0;
  }
  /** Rechnet ein Stück weiter, höchstens so viele Millisekunden. @returns {boolean} noch etwas zu tun? */
  rechne(ms = STUECK) {
    const A = this.arbeit; if (!A) return this.forscht && this.forschung ? this.forschung.rechne(ms) : false; const t0 = performance.now(), e = FREIGABEN[ORT]?.regel; if (!e) { this.arbeit = null; return false; } A.offen ||= [['keine', null], ...Object.entries(fassungen(e)), ...(this.forscht ? this.S.eigene.map((x) => [x.name, x.regel]) : [])]; while (performance.now() - t0 < ms) { if (!A.G) { const f = A.offen.shift(); if (!f) { this._werte(A.gut, A.o); this.arbeit = null; return false; } A.name = f[0]; A.G = new Gang(A.o, mitRegel(f[1] ? baueMerkregel(f[1]) : null)); } if (!A.G.schritt()) { const z = A.G.zahl; A.gut[A.name] = { gewicht: z.gewicht, fehlt: z.fehlt || 0, rechnungen: z.rechnungen }; A.G = null; } } return true;
  }
  /** Was die Forschung angeht: eigene Regeln zählen nur in ihrem Bereich, und nur auf Abschnitten, die nach dem Vorschlag kamen */
  _forsche(gut, o) {
    const S = this.S, lage = lageVon(o.P), s = { ohne: gut.keine }, st = Object.fromEntries(Object.entries(gut).map(([k, g]) => [k, Werkbank.stoerung(s, g)])), basis = st[S.gilt] ?? st.wie; for (const x of S.eigene.slice()) { if (st[x.name] === undefined || abstand(x.gilt, lage) >= BEREICH) continue; const E = x.E, d = basis - st[x.name]; E.n++; E.d += d; E.dq += d * d; E.s += st[x.name]; E.letzte.push(Number(d.toFixed(4))); if (E.letzte.length > 5) E.letzte.shift(); if (!E.schlecht || d < E.schlecht.d) { E.schlecht = { d }; this.wege.set(x.name, o); /* nur im Gedächtnis, nie im Buch */ } const m = E.d / E.n, f = Math.sqrt(Math.max(0, E.dq / E.n - m * m) / Math.max(1, E.n - 1)), zuletzt = E.letzte.reduce((a, b) => a + b, 0) / E.letzte.length;
      if (x.stand !== 'bestätigt' && E.n >= MIND && m > 2 * f && m > 0.02) { x.stand = 'bestätigt'; x.seit = S.abschnitte; this.forschung?.urteil(x.welt, x.regelname, 'bestätigt'); for (const y of S.eigene.filter((y) => y !== x && y.welt === x.welt && y.stand === 'bestätigt')) this._fort(y, 'ersetzt'); }
      else if (x.stand === 'bestätigt' && E.letzte.length === 5 && zuletzt < 0) this._fort(x, 'eingeschränkt', true); else if (x.stand !== 'bestätigt' && E.n >= MIND && (m + 2 * f < 0.02 || E.n >= 14)) this._fort(x, 'verworfen', true); }
    this.lage ||= lage; this.gesetzt = null; this._gelte(); if (!this.forscht) return; this.forschung ||= this.neueForschung(); const gilt = S.eigene.find((x) => x.stand === 'bestätigt' && abstand(x.gilt, lage) < BEREICH)?.name || S.gilt; this.letzteAntwort = this.forschung.gib(o, { stoerung: st, gilt: st[gilt] === undefined ? 'wie' : gilt });
  }
  _fort(x, art, urteil = false) { const S = this.S; S.eigene = S.eigene.filter((y) => y !== x); S.frueher.push({ name: x.name, welt: x.welt, text: x.text, art, n: x.E.n, vorteil: Number((x.E.d / Math.max(1, x.E.n)).toFixed(4)) }); if (S.frueher.length > 20) S.frueher.shift(); if (urteil) this.forschung?.urteil(x.welt, x.regelname, art, this.wege.get(x.name) || null); this.wege.delete(x.name); }
  neueForschung() { const e = FREIGABEN[ORT]?.regel; return new Forschungsnetz({ geltend: e, bekannt: Object.values(fassungen(e)).filter(Boolean), speicher: this.welten, saat: this.S.zaehler + 1, beiVorschlag: (b) => this.vorschlag(b) }); }
  /** Post aus dem Netz: Eine Welt schlägt eine Regel vor. Sie steht ab jetzt zur Prüfung, bewirkt aber nichts */
  vorschlag(b) { const S = this.S, c = b.inhalt; if (S.eigene.some((x) => x.regelname === c.name)) return; if (S.eigene.length >= HOECHST) { /* Kein Platz: Es geht, wer bisher am wenigsten brachte und schon zweimal dran war. Gibt es niemanden, wartet die Neue auf den nächsten Fund ihrer Welt */ const y = S.eigene.filter((x) => x.stand !== 'bestätigt' && x.E.n > 1).sort((p, q) => p.E.d / p.E.n - q.E.d / q.E.n)[0]; if (!y) return; this._fort(y, 'verdrängt'); } S.eigene.push({ name: `eigene ${++S.zaehler}`, welt: b.von, regel: c.regel, regelname: c.name, text: c.text, neu: c.neu, gilt: c.gilt, innen: c.stoerung, stand: 'vorgeschlagen', seit: S.abschnitte, E: leer() }); (this.protokollEigene ||= {})[`eigene ${S.zaehler}`] = { regel: c.regel, name: c.name, innen: c.stoerung, welt: b.von }; this.sichere(); }
  /** Der Forschungsstand als Text, und zurück. Wege stehen nur hier, nicht im Buch */
  async sichereForschung(o) { return this.forschung ? this.forschung.sichere(o) : null; }
  async ladeForschung(text) { const e = FREIGABEN[ORT]?.regel; this.forschung = await Forschungsnetz.lade(text, { bekannt: Object.values(fassungen(e)).filter(Boolean), speicher: this.welten, beiVorschlag: (b) => this.vorschlag(b) }); return this.forschung; }
  vergissForschung() { this.forschung = null; this.S.eigene = []; this.S.frueher = []; this.lage = null; this.gesetzt = null; this._gelte(); this.sichere(); }
  /** Ein Abschnitt ist nachgespielt: Vorteil jeder Fassung gegen „keine“ */
  _werte(gut, o = null) {
    // Um welchen Anteil weniger gestört? Wo ohne Regel fast nichts stört, zählt stattdessen ein Viertel dessen, was in einer gewöhnlichen Minute vorkommt: So fällt auch auf, wenn erst die Regel stört
    if (o && (this.forscht || this.S.eigene.length)) this._forsche(gut, o); const n0 = gut.keine, L = Object.values(gut), a = L.some((g) => g.gewicht > 0.15) ? 1 : 0, b0 = L.some((g) => g.fehlt > 8) ? 1 : 0, S = this.S; if (!a && !b0) return; /* nichts passiert, nichts gelernt */ const G = Math.max(n0.gewicht, 0.8), F = Math.max(n0.fehlt, 65), w = (g) => ((a ? (n0.gewicht - g.gewicht) / G : 0) + (b0 ? (n0.fehlt - g.fehlt) / F : 0)) / (a + b0); S.abschnitte++; for (const [k, g] of Object.entries(gut)) { if (k === 'keine' || k.startsWith('eigene ')) continue; const d = w(g), E = (S.E[k] ||= { n: 0, s: 0, q: 0, d: 0, dq: 0 }), b = w(gut.wie); E.n++; E.s += d; E.q += d * d; E.d += d - b; E.dq += (d - b) ** 2; } this.protokoll.push({ abschnitt: S.abschnitte, vorteil: Object.fromEntries(Object.keys(gut).filter((k) => k !== 'keine').map((k) => [k, Number(w(gut[k]).toFixed(4))])), gilt: S.gilt }); if (this.protokoll.length > 30) this.protokoll.shift(); this._denke(); this.sichere();
  }
  _denke() {
    const S = this.S, st = (E, a, q) => { const m = E[a] / E.n, v = Math.max(0, E[q] / E.n - m * m); return { m, f: Math.sqrt(v / Math.max(1, E.n - 1)) }; }; if (S.abschnitte < MIND || !S.E.wie) return; let gilt = 'wie', best = 0; for (const [k, E] of Object.entries(S.E)) { if (k === 'wie' || E.n < MIND) continue; const { m, f } = st(E, 'd', 'dq'); if (m > 2 * f && m > 0.01 && m > best) { best = m; gilt = k; } } const g = st(S.E[gilt], 's', 'q'); if (g.m + 2 * g.f < 0) gilt = 'keine'; if (gilt !== S.gilt) { S.gilt = gilt; S.seit = S.abschnitte; this.gesetzt = null; this._gelte(); }
  }
  /** In Worten und Zahlen, nur was aus dem Buch kommt */
  bericht() { const S = this.S; return { gilt: S.gilt, aktiv: this.aktiv || S.gilt, zurueck: !!S.zurueck, eigene: S.eigene.map((x) => ({ name: x.name, welt: x.welt, text: x.text, neu: x.neu, stand: x.stand, bereich: lageText(x.gilt), abschnitte: x.E.n, vorteil: x.E.n ? Number((x.E.d / x.E.n).toFixed(4)) : null })), frueher: S.frueher, abschnitte: S.abschnitte, seit: S.seit, vorteil: Object.fromEntries(Object.entries(S.E).map(([k, E]) => [k, { abschnitte: E.n, gegenKeine: Number((E.s / E.n).toFixed(4)), gegenGeltende: Number((E.d / E.n).toFixed(4)) }])) }; }
}
export { merkregel };
