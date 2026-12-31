// TERRA INFINITY – Einbau in die laufende App. Alles hier lässt sich einzeln abschalten (schalter.js); dann läuft TERRA wie in Fassung 0.22.
import { bus } from '../core/events.js';
import { neu } from './schalter.js';
import { Schrittbuch } from './schrittbuch.js';
import { Groesse } from './groesse.js';
import { Leiber } from './leiber.js';
import { Krakenklang } from './krakenklang.js';
import { Augenlicht } from './augenlicht.js';
import { Dinge } from './dinge.js';
import { Fischerin } from './fischerin.js';
import { Traeger } from './traeger.js';
import { Weltennetz } from './welten/netz.js';
import { Hof } from './welten/hof.js';
import { Versuche } from './welten/versuche.js';
import { Funde } from './welten/funde.js';
import { Lagersteg } from './welten/kueste.js';
import { Buch } from './welten/buch.js';
import { Tuk } from './welten/kerbwelt.js';
import { Anleger } from './welten/anleger.js';
import { taktplan } from './welten/taktwelt.js';
import { Flut } from './welten/flut.js';
import { Dunkelwelt } from './welten/dunkel.js';
import { Mitschnitt } from './mitschnitt.js';
import { Reise } from './reise/reise.js';
import { Fahrt } from './fahrt/fahrt.js';
import { Ankommen } from './ankommen.js';
import { Gespuer } from './gespuer/index.js';
import { Bildwahl } from './bild/wahl.js';
import { planVon } from '../avatar/figures.js';

export function einbau(app) {
  if (app.infinity) return app.infinity; const I = (app.infinity = { app, buch: new Schrittbuch(app), groesse: new Groesse(app), leiber: new Leiber(app), kraken: new Krakenklang(app), augen: new Augenlicht(app), dinge: new Dinge(app), traeger: new Traeger(app), netz: new Weltennetz(app), hof: new Hof(app), versuche: new Versuche(app), funde: new Funde(app), steg: null, tuk: null, anleger: null, taktplan, flut: new Flut(app), dunkel: null, mit: null, reise: null, fahrt: null, ankommen: new Ankommen(app), weltbuch: new Buch(app), fischerin: new Fischerin(app), gespuer: null,
    /** Der Teil, der gerade eine kleinere Welt führt, oder null (app.js) */
    get klein() { return this.reise?.an ? this.reise : this.fischerin.an ? this.fischerin : this.gespuer?.an ? this.gespuer : null; }, nah(nah) { if (this.reise.an) { this.reise.nah(nah); return; } if (this.gespuer.an) { this.gespuer.nah(nah); return; } this.gespuer.nah(nah); if (!this.klein) { this.dinge.nah(nah); this.hof.nah(nah); this.steg.nah(nah); this.anleger.nah(nah); this.dunkel.nah(nah); } this.fischerin.nah(nah); this.tuk.nah(nah); this.reise.nah(nah); },
    /** Aus den Welten zurück an die Küste: dorthin, wo man hineinging */
    async heim(W) { const S = app.genesis?.spiel?.schoepf, w0 = S?.welten.finde('w0'), wo = W?.akte?.tor || null; if (!w0) return false; if (W?.eltern === 'kerbe') { if (!(await S.welten.hinein(w0, { still: true }))) return false; return this.fischerin.fortsetzen(); } return S.welten.hinein(w0, { still: true, ...(wo ? { wo } : {}) }); },
    bild(dt) { this.fahrt.nimm(dt); this.bildwahl.bild(); if (this.gespuer.an || this.gespuer.filmHand) this.gespuer.bild(dt); if (this.klein && !this.klein.fuehlt) { if (this.augen.k > 0) this.augen.weg(); if (!this.reise.an) this.mit.nimm(dt); return; } this.augen.bild(dt); this.mit.nimm(dt); }, frame(dt) { if (this.mit?.laeuft || this.reise?.an) return; this.netz.verbinde(); this.ankommen.frame(dt); this.kraken.frame(dt); if (!this.klein) this.groesse.frame(dt); this.traeger.frame(dt); this.dinge.frame(dt); this.hof.frame(dt); this.versuche.frame(dt); this.fischerin.frame(dt); this.gespuer.frame(dt); this.steg.frame(dt); this.flut.frame(dt); this.anleger.frame(dt); this.tuk.frame(dt); this.dunkel.frame(dt); if (neu.halt) this.leiber.frame(); else this.leiber.L.length = 0; } });
  I.steg = new Lagersteg(app); I.tuk = new Tuk(app); I.anleger = new Anleger(app); I.dunkel = new Dunkelwelt(app); I.mit = new Mitschnitt(app); I.reise = new Reise(app); I.fahrt = new Fahrt(app); I.gespuer = new Gespuer(app); I.bildwahl = new Bildwahl(app);
  // Als Mensch durch die Welten von GENESIS: Bisher wurde dort jeder zum Wesen
  try { I.mensch = localStorage.getItem('terra.infinity.mensch') === '1'; } catch { I.mensch = false; }
  I.alsMensch = (an) => { I.mensch = !!an; try { localStorage.setItem('terra.infinity.mensch', an ? '1' : '0'); } catch { /* gilt bis zum Schließen */ } if (app.world.own) I.gestalt(); };
  I.gestalt = () => { const A = app.avatars; if (!I.mensch) { A.setGestalt('wesen'); return; } const id = A.look.figure; if (planVon(id)) A.look.figure = 'human-f4'; A.setGestalt(null); if (planVon(id)) A.look.figure = id; A.local.start(); };
  // Ansicht und Horizont merkt sich das Gerät
  const K = (I.kamera = { ansicht: 'verfolger', ruhig: false, setze(k, x) { this[k] = x; this.gilt(); try { localStorage.setItem('terra.infinity.kamera', JSON.stringify({ ansicht: this.ansicht, ruhig: this.ruhig })); } catch { /* gilt bis zum Schließen */ } }, gilt() { for (const r of [app.rig, I.fischerin.kerbe.rig, I.gespuer.kerbe.rig]) if (r) { r.firstPerson = this.ansicht === 'augen'; r.ansicht = this.ansicht === 'augen' ? 'verfolger' : this.ansicht; r.ruhig = this.ruhig; } } }); try { const j = JSON.parse(localStorage.getItem('terra.infinity.kamera') || 'null'); if (j) { if (['verfolger', 'schulter', 'augen'].includes(j.ansicht)) K.ansicht = j.ansicht; K.ruhig = !!j.ruhig; } } catch { /* Vorgabe */ } if (K.ansicht !== 'verfolger' || K.ruhig) K.gilt();
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./infinity.css', import.meta.url).href; document.head.append(l);
  import('./menue.js').then((m) => m.registriere(app, I)).catch((e) => console.info('[infinity] Menü nicht geladen:', e?.message || e));
  // Ein Zurücksetzen durch das Programm bleibt nie unbemerkt: Der Ablauf davor wird von selbst festgehalten, höchstens einmal je Minute
  let zuletzt = -1e9; bus.on('halt:rettung', () => { const t = performance.now(); if (t - zuletzt < 60000) return; zuletzt = t; setTimeout(() => I.merke?.('Von selbst festgehalten: Das Programm musste die Figur zurücksetzen.').catch(() => {}), 60); });
  return I;
}
