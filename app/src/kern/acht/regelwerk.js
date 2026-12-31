// Der gemeinsame Regelspeicher aller Tafeln und Generationen einer TERRA-Installation. Jede Regelfassung liegt genau einmal da und wird nie verändert; eine Verbesserung ist eine neue Fassung.
// Ein einziger Zähler steigt bei jeder Freigabe und jedem Widerruf. Wer seinen letzten Stand kennt, weiß mit einem Vergleich, ob es etwas Neues gibt. Schlafende Tafeln kosten deshalb nichts.
// Reines JSON, keine Uhr, kein Zufall: Aus demselben Protokoll entsteht überall derselbe Speicher.
const js = JSON.stringify;
/** Kurze Prüfzahl eines Inhalts (zweimal 32 Bit). Sie dient dem Wiederfinden gleicher Inhalte; Ausgaben auf Dateien tragen zusätzlich SHA-256 */
export function streu(t) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0'); }
/** Dieselben Schlüssel immer in derselben Reihenfolge, damit Gleiches gleich aussieht */
export const kanon = (o) => (Array.isArray(o) ? `[${o.map(kanon).join(',')}]` : o && typeof o === 'object' ? `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${js(k)}:${kanon(o[k])}`).join(',')}}` : js(o) ?? 'null');
export const LEER_R = () => ({ v: 1, zaehler: 0, inhalt: {}, fassung: {}, aktuell: {}, protokoll: [], ab: 1, gesperrt: {} });
export const WER = ['GENESIS', 'Claude', 'Mensch', 'Modell'];
/** Gleicher Fachbereich? Ein leerer Bereich gilt überall */
export const imBereich = (b, fach) => !b?.length || b.includes(fach);
export class Regelwerk {
  constructor(d = LEER_R()) { this.d = d; }
  get zaehler() { return this.d.zaehler; }
  /**
   * Freigabe in einem Zug: Inhalt, Fassung, Verweis, Protokoll und Zähler entstehen als neuer Zustand und werden erst am Ende eingesetzt. Bricht vorher etwas ab, bleibt der alte Zustand unberührt.
   * r: { regel, inhalt: { p, ein, aus, … }, name, text, bereich: [Fächer], gilt: Bedingung in Worten, faelle, gegen, herkunft: { wer, wo, wie }, haengtAb: [Fassungen], beleg: Ergebnis des unabhängigen Prüfers }
   */
  gibFrei(r, { ursache = null } = {}) {
    if (!r.regel || !r.inhalt) throw new Error('Regel ohne Kennung oder Inhalt'); if (!r.beleg?.gut) throw new Error('Nicht bestätigt: Ohne unabhängigen Beleg wird keine Regel freigegeben'); if (!WER.includes(r.herkunft?.wer)) throw new Error('Herkunft fehlt'); for (const a of r.haengtAb || []) if (!this.d.fassung[a]) throw new Error(`Abhängigkeit ${a} fehlt`); else if (this.d.gesperrt[a]) throw new Error(`Abhängigkeit ${a} ist widerrufen`);
    const d = this.d, h = streu(kanon(r.inhalt)), alt = d.aktuell[r.regel], v = Math.max(0, ...Object.values(d.fassung).filter((f) => f.regel === r.regel).map((f) => f.version)) + 1, id = `${r.regel}@${v}`, nr = d.zaehler + 1;
    if (alt && d.fassung[alt].inhalt === h && kanon(d.fassung[alt].bereich) === kanon(r.bereich || []) && !d.gesperrt[alt]) return null; // nichts Neues: keine Meldung
    const f = { id, regel: r.regel, version: v, inhalt: h, name: r.name || r.regel, text: r.text || '', bereich: r.bereich || [], gilt: r.gilt || '', werte: r.werte || null, deckt: r.deckt || null, faelle: (r.faelle || []).slice(0, 12), gegen: (r.gegen || []).slice(0, 8), herkunft: r.herkunft, haengtAb: r.haengtAb || [], beleg: r.beleg, vor: alt || null, seit: nr }, e = { nr, art: alt ? 'besser' : 'neu', regel: r.regel, fassung: id, version: v, bereich: f.bereich, typ: `${(r.inhalt.ein || []).join()}>${r.inhalt.aus || ''}`, ursprung: r.herkunft.wo || r.herkunft.wer, ursache: ursache || `U${nr}` };
    this.d = { ...d, zaehler: nr, inhalt: d.inhalt[h] ? d.inhalt : { ...d.inhalt, [h]: r.inhalt }, fassung: { ...d.fassung, [id]: f }, aktuell: { ...d.aktuell, [r.regel]: id }, protokoll: [...d.protokoll, e] }; return e;
  }
  /** Widerruf mit Vorrang: sperrt die Fassung und alles, was davon abhängt. Der Verweis geht auf die letzte brauchbare Fassung zurück oder bleibt offen */
  widerrufe(id, grund, { wer = 'Prüfer', ursache = null } = {}) {
    const d = this.d; if (!d.fassung[id]) throw new Error(`${id} gibt es nicht`); if (d.gesperrt[id]) return null; const nr = d.zaehler + 1, weg = new Set([id]); for (let n = -1; n !== weg.size;) { n = weg.size; for (const f of Object.values(d.fassung)) if (!d.gesperrt[f.id] && f.haengtAb.some((a) => weg.has(a))) weg.add(f.id); }
    const gesperrt = { ...d.gesperrt }; for (const w of weg) gesperrt[w] = { nr, grund: w === id ? grund : `hängt von ${id} ab` }; const aktuell = { ...d.aktuell }; for (const w of weg) { const r = d.fassung[w].regel; if (aktuell[r] !== w) continue; const gut = Object.values(d.fassung).filter((f) => f.regel === r && !gesperrt[f.id]).sort((a, b) => b.version - a.version)[0]; if (gut) aktuell[r] = gut.id; else delete aktuell[r]; }
    const f = d.fassung[id], e = { nr, art: 'widerruf', regel: f.regel, fassung: id, version: f.version, bereich: f.bereich, mit: [...weg].filter((w) => w !== id), nun: aktuell[f.regel] || null, ursprung: wer, grund, ursache: ursache || `U${nr}` }; this.d = { ...d, zaehler: nr, gesperrt, aktuell, protokoll: [...d.protokoll, e] }; return e;
  }
  gueltig(id) { return !!this.d.fassung[id] && !this.d.gesperrt[id]; }
  fassung(id) { const f = this.d.fassung[id]; return f ? { ...f, inhalt: this.d.inhalt[f.inhalt], pruefzahl: f.inhalt } : null; }
  /** Jetzt gültige Fassung einer Regel. stand: so, wie sie bei diesem Zählerstand war (für laufende Aufgaben); ein Widerruf gilt trotzdem sofort */
  aktuell(regel, stand = null) { if (stand === null) return this.d.aktuell[regel] ? this.fassung(this.d.aktuell[regel]) : null; const f = Object.values(this.d.fassung).filter((x) => x.regel === regel && x.seit <= stand && !this.d.gesperrt[x.id]).sort((a, b) => b.version - a.version)[0]; return f ? this.fassung(f.id) : null; }
  /** Alle jetzt gültigen Regeln für ein Fach oder einen Eingabetyp */
  verzeichnis({ fach = null, typ = null } = {}) { return Object.values(this.d.aktuell).map((id) => this.fassung(id)).filter((f) => (!fach || imBereich(f.bereich, fach)) && (!typ || `${(f.inhalt.ein || []).join()}>${f.inhalt.aus || ''}` === typ)); }
  /**
   * Was ist seit diesem Stand geschehen? Mehrere Verbesserungen derselben Regel werden zu einer Meldung, Widerrufe stehen immer einzeln und zuerst. Reicht das gekürzte Protokoll nicht zurück, gilt das vollständige Verzeichnis.
   */
  seit(stand) {
    const d = this.d; if (stand >= d.zaehler) return { stand: d.zaehler, ereignisse: [], luecke: false }; if (stand + 1 < d.ab) return { stand: d.zaehler, luecke: true, ereignisse: [...Object.entries(d.gesperrt).filter(([, g]) => g.nr > stand).map(([id, g]) => ({ nr: g.nr, art: 'widerruf', regel: d.fassung[id].regel, fassung: id, version: d.fassung[id].version, bereich: d.fassung[id].bereich, mit: [], nun: d.aktuell[d.fassung[id].regel] || null, grund: g.grund, ursache: `W${g.nr}` })), ...Object.values(d.aktuell).map((id) => d.fassung[id]).filter((f) => f.seit > stand).map((f) => ({ nr: f.seit, art: 'besser', regel: f.regel, fassung: f.id, version: f.version, bereich: f.bereich, typ: `${(d.inhalt[f.inhalt].ein || []).join()}>${d.inhalt[f.inhalt].aus || ''}`, ursprung: f.herkunft.wo || f.herkunft.wer, ursache: `U${f.seit}` }))] };
    const N = d.protokoll.filter((e) => e.nr > stand), W = N.filter((e) => e.art === 'widerruf'), neu = {}; for (const e of N) if (e.art !== 'widerruf' && !d.gesperrt[e.fassung] && d.aktuell[e.regel] === e.fassung) neu[e.regel] = { ...e, zusammen: (neu[e.regel]?.zusammen || 0) + 1 }; return { stand: d.zaehler, luecke: false, ereignisse: [...W, ...Object.values(neu)] };
  }
  /** Altes Protokoll ablegen; Fassungen, Sperren und Verzeichnis bleiben vollständig */
  kuerze(behalte = 200) { const P = this.d.protokoll; if (P.length <= behalte) return 0; const n = P.length - behalte; this.d = { ...this.d, protokoll: P.slice(n), ab: P[n].nr }; return n; }
  /** Nur was eine Fassung wirklich braucht: Inhalt, Fassung, Abhängigkeiten. Für die Rechnung „gelesene Bytes“ */
  bytes(id) { const f = this.d.fassung[id]; return f ? js(this.d.inhalt[f.inhalt]).length + js({ id, name: f.name, text: f.text, bereich: f.bereich, gilt: f.gilt, faelle: f.faelle, gegen: f.gegen }).length : 0; }
  groesse() { const d = this.d; return { inhalt: js(d.inhalt).length, fassungen: js(d.fassung).length, verweise: js(d.aktuell).length + js(d.gesperrt).length + String(d.zaehler).length, protokoll: js(d.protokoll).length, alles: js(d).length }; }
  /** Ausgabe mit Prüfsumme und geprüftes Einlesen. Ein eingelesener Stand kann eine Sperre nie aufheben */
  alsText(sha = null) { return js({ art: 'terra-regelwerk', v: 1, sha, d: this.d }); }
  static ausText(t, pruefe = null) { let o; try { o = JSON.parse(t); } catch { throw new Error('Die Datei ist beschädigt'); } if (o?.art !== 'terra-regelwerk' || o.v !== 1) throw new Error('Das ist kein TERRA-Regelwerk'); if (pruefe && o.sha !== pruefe(kanon(o.d))) throw new Error('Die Prüfsumme stimmt nicht'); const d = o.d; for (const id in d.fassung) { const f = d.fassung[id], i = d.inhalt[f.inhalt]; if (!i || streu(kanon(i)) !== f.inhalt) throw new Error(`Der Inhalt von ${id} fehlt oder wurde verändert`); } for (const r in d.aktuell) if (!d.fassung[d.aktuell[r]] || d.gesperrt[d.aktuell[r]]) throw new Error(`Der Verweis auf ${r} ist ungültig`); return new Regelwerk(d); }
  /** Zwei Stände zusammenführen (zum Beispiel nach dem Einlesen einer Sicherung): Jede Sperre bleibt, neue Fassungen kommen dazu, bei Streit entscheidet nicht die Reihenfolge, sondern der Prüfer */
  vereine(andere) { const A = this.d, B = andere.d, streit = [], neu = []; for (const [id, g] of Object.entries(B.gesperrt)) if (A.fassung[id] && !A.gesperrt[id] && A.fassung[id].inhalt === B.fassung[id].inhalt) this.widerrufe(id, g.grund, { wer: 'Sicherung' }); for (const f of Object.values(B.fassung).sort((a, b) => a.seit - b.seit)) { const a = this.d.fassung[f.id]; if (a) { if (a.inhalt !== f.inhalt) streit.push(f.id); continue; } if (B.gesperrt[f.id]) continue; neu.push(f.id); this.d = { ...this.d, zaehler: this.d.zaehler + 1, inhalt: { ...this.d.inhalt, [f.inhalt]: B.inhalt[f.inhalt] }, fassung: { ...this.d.fassung, [f.id]: { ...f, seit: this.d.zaehler + 1 } }, protokoll: [...this.d.protokoll, { nr: this.d.zaehler + 1, art: 'besser', regel: f.regel, fassung: f.id, version: f.version, bereich: f.bereich, typ: `${(B.inhalt[f.inhalt].ein || []).join()}>${B.inhalt[f.inhalt].aus || ''}`, ursprung: 'Sicherung', ursache: `U${this.d.zaehler + 1}` }] }; const j = this.d.aktuell[f.regel]; if (!j || this.d.fassung[j].version < f.version) this.d = { ...this.d, aktuell: { ...this.d.aktuell, [f.regel]: f.id } }; } return { neu, streit }; }
}
