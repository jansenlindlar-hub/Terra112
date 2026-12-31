// Eigene Figuren und ihre Dinge in der Welt: Sie stehen, wo man sie hingestellt hat, gehen mit, sprechen, heben auf und legen ab. Ort, Haltung und was sie in der Hand haben, bleibt gespeichert – auch nach dem Schließen der App.
import * as THREE from '../../vendor/three.min.js';
import { createAvatarNow } from '../avatar/index.js';
import { DINGE, ding as baueDing, weg } from '../features/genesis/labor/film/requisiten.js';
import * as E from './eigene.js';
import { Griff } from './greifen.js';
import { FUEHRUNG, lichtAus } from './licht.js';
import { setlicht } from '../features/genesis/labor/film/kino.js';
import * as L from './speicher.js';
import { EigeneBauten } from '../bau/welt.js';
import { istEigen, ladeDing, titel } from '../bau/dinge.js';
import * as Auf from '../stimme/aufnahme.js';
const NAH = 95, FERN = 125, WINKEL = (a) => Math.atan2(Math.sin(a), Math.cos(a)), AKK = { Schlüssel: 'den Schlüssel', Kompass: 'den Kompass', Taschenuhr: 'die Taschenuhr', Laterne: 'die Laterne', Mütze: 'die Mütze', Messer: 'das Messer', Flöte: 'die Flöte', Notizbuch: 'das Notizbuch', Suppentopf: 'den Suppentopf', Glocke: 'die Glocke', Kürbis: 'den Kürbis', Boot: 'das kleine Boot', Brief: 'den Brief' };
/** Wie man das Ding im Satz nennt */
const nenne = (was) => AKK[was] || (titel(was) ? `„${titel(was)}“` : 'es');
const wahl = (A, n) => A[Math.abs(n | 0) % A.length];
export class EigeneLeute {
  constructor(spiel) { this.sp = spiel; this.L = []; this.D = []; this.place = null; this.nr = 0; this.t = 0; this.bauten = new EigeneBauten(spiel); }
  get app() { return this.sp.app; }
  get welt() { return this.place?.welt || null; }
  betritt(place) { this.bauten.bereit = this.bauten.betritt(place); return (this.bereit = this._betritt(place)); }
  async _betritt(place) { const nr = ++this.nr; this.raeume(); this.place = place; let A = []; try { await E.geladen(); A = await L.alle('welt'); } catch (e) { console.info('[figur] Welt', e?.message || e); } for (const q of A) if (q.art === 'ding' && (q.welt || null) === (place.welt || null) && istEigen(q.was)) await ladeDing(q.was).catch(() => false); if (nr !== this.nr || this.place !== place) return; for (const q of A) if ((q.welt || null) === this.welt && q.art === 'ding' && !q.traeger) this.D.push({ ...q, o: null }); for (const q of A) if ((q.welt || null) === this.welt && q.art === 'figur' && (await E.lies(q.fig))) this.L.push(this._person(q, A.find((d) => d.art === 'ding' && d.traeger === q.id))); }
  _person(q, haelt = null) { return { ...q, haelt: haelt ? { ...haelt } : null, a: null, v: 0, d: 0, ziel: null, sagte: 0 }; }
  raeume() { for (const q of this.L) this._fort(q); for (const d of this.D) if (d.o) { d.o.removeFromParent(); weg(d.o); d.o = null; } this.L = []; this.D = []; }
  verlasse() { this.nr++; this.raeume(); this.bauten.verlasse(); this.place = null; }
  _fort(q) { q.a?.dispose?.(); q.a = q.griff = null; }
  _sichere(q) { const { id, art, fig, x, z, yaw, folgt } = q; L.schreibe(id, { id, art, fig, welt: this.welt, x, z, yaw, folgt: !!folgt, geaendert: Date.now() }, 'welt').catch((e) => this.sp.sage(e.message, 5200)); }
  _sichereDing(d) { const { id, was, x, z, yaw, traeger, beschaedigt } = d; L.schreibe(id, { id, art: 'ding', was, welt: this.welt, x, z, yaw, traeger: traeger || null, beschaedigt: !!beschaedigt, geaendert: Date.now() }, 'welt').catch((e) => this.sp.sage(e.message, 5200)); }
  /** Trockene, freie Stelle in dieser Entfernung vor dem Spieler */
  _vorn(m = 3.2) { const P = this.app.player.pos, r = this.app.engine.camera.getWorldDirection(new THREE.Vector3()), w0 = Math.atan2(r.x, r.z), h = (x, z) => this.place.h(x, z); for (const [dw, k] of [[0.42, 1.1], [-0.42, 1.1], [0.8, 1], [-0.8, 1], [0, 0.6], [0, 1.5], [1.6, 0.8], [-1.6, 0.8]]) { const w = w0 + dw, q = { x: P.x + Math.sin(w) * m * k, z: P.z + Math.cos(w) * m * k }, y = h(q.x, q.z); if (y > 0.3 && Math.abs(y - h(P.x, P.z)) < 1.6 && !this.app.world.collision?.insideBuilding?.(q.x, q.z, y + 1)) return q; } return { x: P.x + Math.sin(w0) * m, z: P.z + Math.cos(w0) * m }; }
  /** Stellt eine Figur vor den Spieler. Steht sie schon in dieser Welt, kommt sie her */
  stelle(fig) { const P = this.app.player.pos, s = this._vorn(), yaw = Math.atan2(P.x - s.x, P.z - s.z); let q = this.L.find((x) => x.fig === fig); if (q) { Object.assign(q, { x: s.x, z: s.z, yaw, folgt: false, ziel: null }); this._fort(q); } else { q = this._person({ id: `steht-${fig}`, art: 'figur', fig, x: s.x, z: s.z, yaw, folgt: false }); this.L.push(q); } this._sichere(q); return q; }
  /** Legt ein Ding hin */
  legeHin(was, wo = this._vorn(2.2)) { const d = { id: `ding-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, art: 'ding', was, x: wo.x, z: wo.z, yaw: Math.random() * 6.28, traeger: null, o: null }; this.D.push(d); this._sichereDing(d); return d; }
  _boden(x, z, y0) { const y = this.place.h(x, z), D = this.place.collision?.deckAt?.(x, z, (y0 ?? y) + 1.3); return Number.isFinite(D) && D > y ? D : y; }
  _zeig(q) {
    const st = this.app.engine.level; q.a = createAvatarNow({ scene: 'world', look: { figure: q.fig }, quality: st, jetpack: false, shadow: st !== 'low', remote: false }); const a = q.a; a.root.visible = false; this.app.engine.scene.add(a.root); a.ready.then(() => { if (q.a !== a || !a.figure || a.figure.mannequin) return; a.root.visible = true; q.griff = new Griff(a.figure, a.root); if (q.haelt) q.griff.gib(baueDing(q.haelt.was)); a.figure.face?.sprich?.(() => this.sp.stimme?.mund?.(q.id)); });
  }
  frame(dt, Li, nah) {
    this.bauten.frame(dt, Li); if (!this.place || (!this.L.length && !this.D.length)) { if (this.hell) { lichtAus(); this.hell = false; this.glimm = 0; } return; } const P = this.app.player.pos; this.t += dt; this._gespraechslicht(dt);
    for (const d of this.D) { const l = Math.hypot(d.x - P.x, d.z - P.z); if (l < 60 && !d.o) { d.o = baueDing(d.was); d.o.position.set(d.x, this._boden(d.x, d.z) + 0.012, d.z); d.o.rotation.y = d.yaw || 0; this.app.engine.scene.add(d.o); } else if (l > 80 && d.o) { d.o.removeFromParent(); weg(d.o); d.o = null; } if (l < 22) Li.punkt(d.x, this._boden(d.x, d.z) + 0.16, d.z, 0.22, [1, 0.8, 0.42], 0.35 + 0.25 * Math.sin(this.t * 2.4 + d.x)); }
    for (const q of this.L) {
      const d = (q.d = Math.hypot(q.x - P.x, q.z - P.z)); if (!q.a && d < NAH) this._zeig(q); else if (q.a && d > FERN) { this._fort(q); continue; } if (!q.a) continue; this._geh(q, dt, P); const y = this._boden(q.x, q.z, q.y); q.y = q.y === undefined ? y : q.y + (y - q.y) * Math.min(1, dt * 12); q.a.root.position.set(q.x, q.y, q.z); q.a.root.rotation.y = q.yaw; q.a.update(dt, { mode: q.v < 0.12 ? 'idle' : q.v < 2.1 ? 'walk' : 'run', speed: q.v, turn: 0, night: this.place.dunkel || 0 }); q.griff?.nach(dt); if (d < 4 && Math.abs(P.y - q.y) < 3 && !q.griff?.beschaeftigt) nah.push({ x: q.x, y: q.y + 1, z: q.z, r: 3.4, was: 'spReden', tu: () => this.rede(q) });
    }
  }
  /** Licht wie am Set, sobald man jemandem gegenübersteht: weiches Führungslicht von der Sonnenseite, feine Kante von hinten. Nur auf Menschen, die Welt bleibt, wie sie ist */
  _gespraechslicht(dt) {
    const En = this.app.engine; if (En.kino?.look) { this.glimm = 0; this.hell = false; return; } let n = null; for (const q of this.L) if (q.a?.root.visible && q.d < 5.5 && (!n || q.d < n.d)) n = q; const soll = n ? Math.min(1, (5.5 - n.d) / 2.5) * 0.62 : 0; this.glimm = (this.glimm || 0) + (soll - (this.glimm || 0)) * Math.min(1, dt * 2.2); if (this.glimm < 0.01) { if (this.hell) { lichtAus(); this.hell = false; } return; }
    const r = En.camera.getWorldDirection((this._r ||= new THREE.Vector3())), S = En.sunLight, tag = Math.min(1, (S?.intensity || 0) / 3), abend = S && S.color.b < 0.7 * S.color.r ? 1 : 0; if (!this.hell && S) { const x = S.position.x - (S.target?.position.x || 0), z = S.position.z - (S.target?.position.z || 0); this.seite = r.x * z - r.z * x > 0 ? 1 : -1; } this.hell = true;
    const l = setlicht({ gier: Math.atan2(r.x, -r.z), seite: this.seite || 1, tag, abend, spannung: 0, nah: n && n.d < 3 ? 1 : 0.4 }), g = this.glimm; FUEHRUNG.uFuehr.value.set(...l.fuehr).normalize(); FUEHRUNG.uKante.value.set(...l.kante).normalize(); FUEHRUNG.uFuehrF.value.setRGB(...l.fuehrF).multiplyScalar(g); FUEHRUNG.uKanteF.value.setRGB(...l.kanteF).multiplyScalar(g);
  }
  _geh(q, dt, P) {
    let v = 0; const zu = (x, z, halt, tempo) => { const dx = x - q.x, dz = z - q.z, l = Math.hypot(dx, dz); q.yaw += WINKEL(Math.atan2(dx, dz) - q.yaw) * Math.min(1, dt * 6); if (l <= halt) return true; v = Math.min(tempo, 0.4 + (l - halt) * 1.6); const o = { x: q.x + (dx / l) * v * dt, z: q.z + (dz / l) * v * dt }; this.sp.schoepf?.bauh?.schieb?.(o, 0.35, q.y ?? 0, (q.y ?? 0) + 1.7); if (Math.hypot(o.x - q.x, o.z - q.z) < 0.2 * v * dt) q.fest = (q.fest || 0) + dt; else q.fest = 0; q.x = o.x; q.z = o.z; return false; };
    if (q.griff?.beschaeftigt) { q.v = 0; return; } if (q.ziel) { const t = q.ziel, d = t.ding, da = zu(d.x, d.z, 0.46, 1.35); if (q.fest > 3) { q.fest = 0; const w = q.ziel; q.ziel = null; w.nein?.(); } else if (da && Math.abs(WINKEL(Math.atan2(d.x - q.x, d.z - q.z) - q.yaw)) < 0.08) { q.ziel = null; this._heb(q, d).then(t.ja); } } else if (this.sp.redet?.eigen === q || q.d < 3) q.yaw += WINKEL(Math.atan2(P.x - q.x, P.z - q.z) - q.yaw) * Math.min(1, dt * 4); else if (q.folgt && q.d > 3) { zu(P.x, P.z, 2.4, 4.6); if ((q.sT = (q.sT || 0) + dt) > 4) { q.sT = 0; this._sichere(q); } } q.v += (v - q.v) * Math.min(1, dt * 7);
  }
  async _heb(q, d) { const i = this.D.indexOf(d); if (i < 0 || !q.griff || !d.o) return false; const p = d.o.position.clone(); p.y += 0.015; const r = await q.griff.hole(d.o, p); if (!r) return false; this.D.splice(this.D.indexOf(d), 1); d.o = null; d.traeger = q.id; q.haelt = d; this._sichereDing(d); this._sichere(q); return true; }
  async leg(q) { if (!q.haelt || !q.griff) return; const s = { x: q.x + Math.sin(q.yaw) * 0.45, z: q.z + Math.cos(q.yaw) * 0.45 }, y = this._boden(s.x, s.z, q.y) + 0.012, d = q.haelt, o = q.griff.halt; const r = await q.griff.lege(new THREE.Vector3(s.x, y, s.z), { in: this.app.engine.scene }); if (!r) return; Object.assign(d, { x: s.x, z: s.z, yaw: q.yaw, traeger: null, o }); o.rotation.y = q.yaw; q.haelt = null; this.D.push(d); this._sichereDing(d); this._sichere(q); }
  /* ── Reden ── */
  async rede(q) { const f = await E.lies(q.fig); if (!f) return; q.selbst = (await Auf.liste(`figur:${q.fig}`).catch(() => [])).map((a) => a.id); const h = this.place?.uhr ?? 12, n = (q.sagte = (q.sagte || 0) + 1) + Math.floor(this.t), tag = h < 10 ? 'Guten Morgen.' : h > 20 ? 'So spät noch unterwegs?' : h > 17 ? 'Schönes Licht gerade.' : 'Schön, dass du da bist.'; this._karte(q, f, q.sagte < 2 ? `${tag} ${q.haelt ? `Ich habe ${nenne(q.haelt.was)} noch.` : 'Was machen wir?'}` : wahl(q.haelt ? [`Schau, ich trage ${nenne(q.haelt.was)} immer noch bei mir.`, 'Soll ich es behalten oder hinlegen?'] : ['Hier war ich noch nie.', 'Hörst du das Wasser?', 'Ich könnte ewig so stehen.', 'Sag mir, wohin.'], n)); }
  _karte(q, f, text) {
    const sp = this.sp, nahes = this.D.filter((d) => Math.hypot(d.x - q.x, d.z - q.z) < 30).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0], W = []; if (q.haelt) W.push([`Leg ${nenne(q.haelt.was)} hin`, () => { sp._redeZu(); this.leg(q); }]); else if (nahes) W.push([`Heb ${nenne(nahes.was)} auf`, () => { sp._redeZu(); this.bitte(q, nahes); }]); W.push([q.folgt ? 'Bleib hier' : 'Komm mit', () => { q.folgt = !q.folgt; this._sichere(q); this._sag(q, f, q.folgt ? 'Gern. Geh voran.' : 'Gut. Ich warte hier.'); sp._redeZu(); }], ['Erzähl mir etwas', () => this._karte(q, f, this._neues(q))]); if (!q.haelt && !nahes) W.push(['Ich lege etwas hin', () => this._dinge(q, f)]); if (q.selbst?.length) W.push(['Sag deinen eigenen Satz', async () => { sp._redeZu(); const a = await Auf.lies(q.selbst[(q.sNr = (q.sNr || 0) + 1) % q.selbst.length]); if (a) sp.stimme?.spieleAuf(a, { wo: () => [q.x, (q.y || 0) + 1.5, q.z], hall: 0.14, wer: q.id }).catch(() => {}); }]); W.push(['Geh nach Hause', () => { sp._redeZu(); this.entferne(q); }], ['Bis später', () => sp._redeZu()]);
    sp.karte(f.name, text, W); sp.redet = { wer: null, p: q, eigen: q }; this._sag(q, f, text);
  }
  _dinge(q, f) { this.sp.karte(f.name, 'Was soll es sein?', [...DINGE.slice(0, 7).map((n) => [n, () => { this.sp._redeZu(); this.legeHin(n); this._sag(q, f, `Ah, ${nenne(n)}. Soll ich es nehmen?`); }]), ['Doch nichts', () => this.sp._redeZu()]]); this.sp.redet = { wer: null, p: q, eigen: q }; }
  /** Geht hin und hebt auf. @returns Promise<boolean> */
  bitte(q, d) { return new Promise((ja) => { q.folgt = false; q.ziel = { ding: d, ja, nein: () => { this.sp.sage('Da komme ich nicht hin.', 3200); ja(false); } }; }); }
  /** Etwas, das in dieser Welt wirklich geschehen ist */
  _neues(q) { const C = this.sp.leben?.chronik || [], S = this.sp._satz && C.length ? C[(C.length - 1 - (q.erz = (q.erz || 0) + 1) + C.length * 9) % C.length] : null; if (S) { try { const s = this.sp._satz({ k: S.k, V: S.V, v: S.v }); if (s) return `Hast du das gehört? ${s}`; } catch { /* dann eben anders */ } } return 'Es ist gerade still hier. Das ist auch etwas.'; }
  _sag(q, f, text) { const S = this.sp.stimme; if (!S) return; const p = S.profil({ a: E.stimmzahl(f), g: (f.b.form.gross.geschlecht || 0) >= 0 ? 1 : 0, s: 0.25 }, 'de', {}); S.sprich(text, p, { wo: () => [q.x, (q.y || 0) + 1.5, q.z], hall: 0.16, wer: q.id }).catch(() => {}); }
  entferne(q) { if (q.haelt) { const d = q.haelt; Object.assign(d, { x: q.x, z: q.z, traeger: null, o: null }); this.D.push(d); this._sichereDing(d); } this._fort(q); this.L = this.L.filter((x) => x !== q); L.loesche(q.id, 'welt').catch(() => {}); }
}
/** Hinein in GENESIS’ Welt, bis dort alles bereitsteht */
async function inWelt(app) { const g = app.features?.genesis || app.genesis || globalThis.__genesis, warte = (ms) => new Promise((r) => setTimeout(r, ms)); if (!g) throw new Error('GENESIS’ Welt ist hier nicht erreichbar'); app.ruht = false; if (!g.inside) await g.enter(); for (let i = 0; (app.state !== 'world' || !g.place) && i < 300; i++) await warte(200); if (!g.place) throw new Error('Die Welt ist noch nicht da. Versuch es gleich noch einmal'); await g.spiel.geladen; for (let i = 0; !g.spiel.eigene?.place && i < 50; i++) await warte(100); await g.spiel.eigene.bereit; return g.spiel.eigene; }
/** Aus dem Raum „Figuren“: dort hinstellen */
export const stelleHin = async (app, fig) => (await inWelt(app)).stelle(fig);
/** Aus dem Raum „Gebäude und Dinge“: vor sich hinlegen */
export const legeInWelt = async (app, was) => (await inWelt(app)).legeHin(was);
/** Was trägt diese Figur in der Welt? Für den Film: Er sieht es sich an und verändert nichts */
export async function traegt(fig) { try { const was = (await L.alle('welt')).find((d) => d.art === 'ding' && d.traeger === `steht-${fig}`)?.was || null; if (istEigen(was) && !(await ladeDing(was))) return null; return was; } catch { return null; } }
