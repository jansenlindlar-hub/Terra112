// Die Erfinderei: hält GENESIS' eigene Erfindungen fest und reicht Aufträge an den Rechenfaden (kern/erfinden/arbeiter.js) weiter. Spiel, Labor und Nachtschicht benutzen dieselbe.
// Aufgehoben wird im Forschungslager dieses Geräts, exportierbar und löschbar. Jede Erfindung trägt Name, Zweck, Herkunft und Prüfergebnis.
import { alle, loesche, schreibe } from '../labor/lager.js';
import { herkunft, zweckText } from '../../../kern/erfinden/namen.js';
import { kompakt } from './erfunden.js';
import { REZEPTE } from './wissen.js';
const ORT = new URL('../../../../assets/library/erfinder.json', import.meta.url), VOR = 'erfunden-';
class Erfinderei {
  constructor() { this.L = []; this.o = new Map(); this.nr = 0; this.hoerer = new Set(); }
  hoere(f) { this.hoerer.add(f); return () => this.hoerer.delete(f); }
  _sag() { for (const f of this.hoerer) try { f(this); } catch (e) { console.info('[erfinderei]', e?.message || e); } }
  /** Daten laden: mitgelieferte Erfindungen und die eigenen dieses Geräts. Der Rechenfaden startet erst, wenn etwas zu tun ist */
  lade() { return (this._lade ||= (async () => { const D = (this.D = await (await fetch(ORT)).json()), E = await alle(VOR).catch(() => []); this.erfahrung = E.find((e) => e.id === 'erfahrung')?.E || null; this.L = [...(D.eigene || []).map((e) => ({ ...e, mit: 1 })), ...E.filter((e) => e.L && e.id !== 'erfahrung')]; return this; })().catch((e) => { this._lade = null; throw e; })); }
  async _faden() { if (this.w) return; await this.lade(); if (this._start) return this._start; this._start = (async () => { const w = new Worker(new URL('../../../kern/erfinden/arbeiter.js', import.meta.url), { type: 'module', name: 'terra-erfinder' }); await new Promise((ja, nein) => { const t = setTimeout(() => nein(new Error('Der Erfinder antwortet nicht')), 30000); w.onmessage = () => { clearTimeout(t); ja(); }; w.onerror = (e) => { clearTimeout(t); nein(new Error(e.message || 'Der Erfinder startet nicht')); }; }); w.onmessage = ({ data: d }) => { const q = this.o.get(d.nr); if (!q) return; if (d.zwischen) { q.melde?.(d.zwischen); return; } this.o.delete(d.nr); d.fehler ? q.nein(new Error(d.fehler)) : q.ja(d.aus); this._ruhe(); }; w.onerror = (e) => { for (const q of this.o.values()) q.nein(new Error(e.message || 'Der Erfinder ist ausgefallen')); this.o.clear(); this.w = null; }; this.w = w; await this._tu('bereit', { daten: { traeger: this.D.traeger, erfahrung: this.D.erfahrung, paare: this.D.paare }, erfahrung: this.erfahrung, eigene: this.L.map((e) => ({ id: e.id, Z: e.Z, L: e.L.map(voll) })), namen: [...Object.values(REZEPTE).map((r) => String(r.de).toLowerCase()), ...this.L.map((e) => e.name.toLowerCase())], saat: 1 + Math.floor(Math.random() * 1e9) }); })().finally(() => { this._start = null; }); return this._start; }
  _tu(tu, m = {}, melde = null) { const nr = ++this.nr; return new Promise((ja, nein) => { this.o.set(nr, { ja, nein, melde }); this.w.postMessage({ ...m, tu, nr }); }); }
  /** Zwei Minuten ohne Auftrag: Der Faden geht, damit der Speicher dem Spiel gehört */
  _ruhe() { clearTimeout(this._zu); this._zu = setTimeout(() => { if (!this.o.size) { this.w?.terminate(); this.w = null; } }, 120000); }
  async tu(tu, m, melde) { await this._faden(); return this._tu(tu, m, melde); }
  halt() { this.w?.terminate(); this.w = null; for (const q of this.o.values()) q.nein(new Error('Angehalten')); this.o.clear(); }
  /** Etwas erfinden. Z leer: Sie sucht sich selbst eine Lücke. @returns die aufgehobene Erfindung oder { gut: false, grund } */
  async erfinde(Z = [], { von = 'wunsch', budget = 240, melde = null } = {}) { const id = `e${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, r = await this.tu('erfinde', { Z, id, budget }, melde); if (!r.gut) return r; const e = { v: 1, id, name: r.name, g: r.g, Z: r.Z, her: r.her, L: kompakt(r.L), versuche: r.versuche, mass: r.mass.map((v) => Math.round(v * 100) / 100), kg: Math.round(r.kg * 10) / 10, von, zeit: Date.now() }; await this._behalte(e); return { ...e, gut: true }; }
  async _behalte(e) { this.L.push(e); await schreibe(VOR + e.id, e, 'buch').catch(() => {}); this.tu('erfahrung').then((E) => { this.erfahrung = E; return schreibe(`${VOR}erfahrung`, { id: 'erfahrung', E }, 'buch'); }).catch(() => {}); this._sag(); }
  async vergiss(id) { this.L = this.L.filter((e) => e.id !== id); await loesche(VOR + id, 'buch').catch(() => {}); this._sag(); }
  /** Der Gedanke für die Welt: So steht die Erfindung in einem Bauplan (gedanke.js · p) */
  gedanke(e) { return { p: { name: e.name, en: e.name, g: e.g, teile: e.L, halb: Math.max(0.4, Math.max(e.mass[0], e.mass[2]) / 2), erf: e.id } }; }
  /** Meint dieser Satz eine Erfindung mit Namen? Längster Name zuerst */
  imSatz(satz) { const s = ` ${String(satz).toLowerCase().replace(/[^\p{L}\d ]+/gu, ' ')} `; return this.L.filter((e) => s.includes(` ${e.name.toLowerCase()} `) || s.includes(` ${e.name.toLowerCase().split(' mit ')[0]} `)).sort((a, b) => b.name.length - a.name.length)[0] || null; }
  text(e) { return { zweck: zweckText(e.Z), her: herkunft(e.her || [], (k) => REZEPTE[k] || this.L.find((q) => q.id === k && { de: q.name, g: q.g })) }; }
}
/** Aufgehobene Teile haben Vorgaben weggelassen (Drehung eins, Größe eins) */
export const voll = (t) => ({ g: 0, ...t, R: t.R || [1, 0, 0, 0, 1, 0, 0, 0, 1], s: t.s || 1 });
let eine = null; export const erfinderei = () => (eine ||= new Erfinderei());
