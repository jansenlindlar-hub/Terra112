// Das Voynich-Labor: die ganze Handschrift, das Forschungsbuch, Thesen (falls das Paket welche mitbringt) und die Körper, die aus gezeichneten Gefäßen entstehen.
// Was GENESIS hier mitbringt, entstand im Versuch außerhalb der App (packs/voynich/forschung.json); was danach auf diesem Gerät dazukommt, steht im eigenen Teil des Buchs und lässt sich sichern.
import { h, Raum, datei, zahl } from '../huelle.js';
import { dauerhaft } from '../lager.js';
import { Blatt } from './blatt.js';
import { ARTEN, eintraege, fuegeAn, merke, pruefe, stand } from './buch.js';
import { ARBEIT, KATALOG, NACHWEIS, forschung, gross, grossDa, klein, seiten, thesen } from './quelle.js';
const SEKTIONEN = ['Alle', 'Pflanzen', 'Himmel', 'Tierkreis', 'Becken', 'Gefäße', 'Rezepte', 'Text', 'Einband'], wann = (z) => new Date(z).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }), name = (s) => (/^\d/.test(s.f) ? `Blatt ${s.f}` : s.f);

export async function oeffne(app, { seite = null, reiter = null } = {}) {
  const T0 = await thesen().catch(() => null), S = await seiten(), st = await stand().catch(() => ({ sektion: 'Alle' })); let blatt = null, raum = null; dauerhaft();
  const zuSeite = (p) => { if (!blatt) { blatt = new Blatt(S, { beiSeite: (s) => merke({ seite: s.p }).catch(() => {}), kasten: malKasten, zurueck: () => { blatt.schliesse(); blatt = null; if (raum.jetzt === 'seiten') raum.zeige('seiten'); } }); raum.wurzel.append(blatt.wurzel); } blatt.zeige(p); };

  async function malSeiten(feld) {
    const E = await eintraege(), G = await grossDa(), notiz = new Map(); for (const e of E) if (e.seite) notiz.set(e.seite, (notiz.get(e.seite) || 0) + 1); let sek = SEKTIONEN.includes(st.sektion) ? st.sektion : 'Alle'; const chips = h('div', { class: 'voy-chips' }), gitter = h('div', { class: 'voy-gitter' });
    const mal = () => { chips.replaceChildren(...SEKTIONEN.map((x) => { const n = x === 'Alle' ? S.length : S.filter((s) => s.s === x).length; return h('button', { type: 'button', class: x === sek ? 'is-on' : '', 'aria-pressed': x === sek, text: `${x} ${n}`, onclick: () => { sek = st.sektion = x; merke({ sektion: x }).catch(() => {}); mal(); } }); })); gitter.replaceChildren(...S.filter((s) => sek === 'Alle' || s.s === sek).map((s) => h('button', { type: 'button', class: s.w > s.h * 1.2 ? 'breit' : '', 'aria-label': `${name(s)}, ${s.s}`, onclick: () => zuSeite(s.p) }, h('img', { src: klein(s.p), loading: 'lazy', decoding: 'async', alt: '' }), h('small', {}, h('span', { text: s.f }), notiz.has(s.p) || G.has(s.p) ? h('i', { text: `${notiz.get(s.p) || ''}${G.has(s.p) ? ' groß' : ''}` }) : null)))); };
    mal(); if (st.seite && st.seite > 1) feld.append(h('div', { class: 'reihe' }, h('button', { type: 'button', class: 'knopf wichtig', text: `Weiter bei ${name(S[st.seite - 1])}`, onclick: () => zuSeite(st.seite) }))); feld.append(chips, gitter, h('p', { class: 'leise', style: { marginTop: '22px' }, text: `Alle erhaltenen Blätter samt Ausklappseiten, ${S.length} Bilder. Sie liegen in der App und brauchen kein Netz.` }), h('p', { class: 'leise auswaehlbar' }, NACHWEIS, ' ', h('a', { href: KATALOG, target: '_blank', rel: 'noopener', style: { color: 'var(--foam)' }, text: 'Zur Quelle bei Yale' })));
  }

  async function malKasten(k, s) {
    const F = await forschung(), E = (await eintraege()).filter((e) => e.seite === s.p), W = F.werte?.[s.p]; const G = await grossDa(); if (blatt?.seite !== s) return; k.replaceChildren();
    if (W?.length) k.append(h('h3', { text: 'Gemessen' }), h('ul', { class: 'facts auswaehlbar' }, W.map(([n, v, e]) => h('li', { text: `${n}: ${typeof v === 'number' ? zahl(v, v < 10 && v % 1 ? 2 : 0) : v}${e ? ` ${e}` : ''}` }))));
    if (E.length) k.append(h('h3', { text: 'Im Forschungsbuch' }), ...E.map((e) => malBefund(e, false)));
    const text = h('textarea', { placeholder: 'Was siehst du auf dieser Seite?', maxLength: 2000 }), art = h('select', { 'aria-label': 'Art des Eintrags' }, ARTEN.map((a) => h('option', { value: a, text: a }))), sag = h('p', { class: 'leise', role: 'status' });
    k.append(h('h3', { text: 'Eigener Eintrag' }), art, h('div', { style: { height: '8px' } }), text, h('div', { class: 'reihe' }, h('button', { type: 'button', class: 'knopf wichtig', text: 'Eintragen', onclick: async () => { try { await fuegeAn({ art: art.value, aussage: text.value, seite: s.p }); malKasten(k, s); } catch (e) { sag.textContent = e.message; } } }), G.has(s.p) ? null : h('button', { type: 'button', class: 'knopf', text: 'In voller Auflösung von Yale holen', onclick: async (ev) => { const b = ev.currentTarget; b.disabled = true; sag.textContent = 'Wird einmalig geladen und bleibt dann auf dem Gerät …'; try { await blatt.mitGross(await gross(s)); sag.textContent = 'Da. Jetzt lässt sich weiter hineinzoomen.'; b.remove(); } catch (e) { b.disabled = false; sag.textContent = `${e.message}. Die mitgelieferte Fassung bleibt.`; } } })), sag);
  }

  const malBefund = (e, mitSeite = true) => { const s = e.seite && S[e.seite - 1]; return h('article', { class: 'befund' }, h('span', { class: `art ${e.art.toLowerCase()}`, text: e.art }), h('span', { class: 'leise', text: [e.wer, e.weg, e.zeit && wann(e.zeit)].filter(Boolean).join(' · ') }), h('p', { class: 'aussage auswaehlbar', text: e.aussage }), e.methode ? h('p', { class: 'leise auswaehlbar', text: `Gemessen mit: ${e.methode}` }) : null, e.gegen ? h('p', { class: 'gegen auswaehlbar', text: `Dagegen spricht: ${e.gegen}` }) : null, mitSeite && s ? h('div', { class: 'reihe' }, h('button', { type: 'button', class: 'knopf', text: `${name(s)} ansehen`, onclick: () => zuSeite(s.p) })) : null); };
  async function malBefunde(feld) {
    const E = await eintraege(); let f = 'Alle'; const chips = h('div', { class: 'voy-chips' }), L = h('div'), wahl = ['Alle', ...ARTEN, 'Widerspruch'], passt = (e) => f === 'Alle' || e.art === f || (f === 'Widerspruch' && e.gegen);
    const mal = () => { chips.replaceChildren(...wahl.map((x) => h('button', { type: 'button', class: x === f ? 'is-on' : '', 'aria-pressed': x === f, text: x, onclick: () => { f = x; mal(); } }))); const T = E.filter(passt).reverse(); L.replaceChildren(...(T.length ? T.map((e) => malBefund(e)) : [h('p', { class: 'leise', text: 'Hierzu steht noch nichts im Buch. Öffne eine Seite und trage ein, was du siehst.' })])); };
    feld.append(h('p', { text: 'Beobachtungen kann jeder an der Seite nachprüfen. Deutungen und Spekulationen stehen getrennt davon, damit nichts ineinanderläuft.' }), chips, L); mal();
    feld.append(h('div', { class: 'reihe' }, h('button', { type: 'button', class: 'knopf', text: 'Buch sichern', onclick: async () => datei('voynich-forschungsbuch.json', JSON.stringify({ quelle: NACHWEIS, gesichert: new Date().toISOString(), eintraege: await eintraege() }, null, 1)) }), h('button', { type: 'button', class: 'knopf', text: 'Buch prüfen', onclick: async (ev) => { const n = await pruefe(); ev.target.textContent = n ? `Eintrag ${n} wurde verändert` : 'Unverändert'; } })));
  }

  async function malThesen(feld) {
    const T = await thesen(), F = await forschung(), U = F.thesen || {}, wort = { offen: 'Noch offen', stuetzt: 'Bisher gestützt', gegen: 'Spricht dagegen', gemischt: 'Gemischtes Bild' }; const A = T.arbeit;
    feld.append(h('h3', { text: A.titel }), h('p', { class: 'leise', text: `${A.von}, ${A.zeit}` }), h('p', { class: 'auswaehlbar', text: A.kern }), h('p', { class: 'leise', text: A.selbst }), h('div', { class: 'reihe' }, h('a', { class: 'knopf', href: ARBEIT, target: '_blank', rel: 'noopener', text: 'Ganze Arbeit lesen (PDF)', style: { color: 'inherit', textDecoration: 'none' } })));
    const these = (t, eigen) => { const u = U[t.id] || { stand: 'offen' }; return h('article', { class: 'voy-these auswaehlbar' }, h('b', { text: t.titel }), h('p', { text: t.kurz, style: { margin: '4px 0' } }), t.pruefung ? h('p', { class: 'leise', text: `Prüfung: ${t.pruefung}` }) : null, t.widerlegt ? h('p', { class: 'leise', text: `Widerlegt, wenn: ${t.widerlegt}` }) : null, eigen ? h('p', { class: `voy-stand ${u.stand}`, text: `${wort[u.stand] || u.stand}${u.text ? `: ${u.text}` : ''}` }) : U[t.id]?.text ? h('p', { class: 'voy-stand gemischt', text: U[t.id].text }) : null); };
    feld.append(h('h3', { text: 'Was sich daraus prüfen lässt' }), ...T.thesen.map((t) => these(t, true)), h('h3', { text: 'Gegenentwürfe' }), ...T.gegenthesen.map((t) => these(t, false)));
  }

  raum = new Raum(app, 'Voynich-Labor', [['seiten', 'Seiten', malSeiten], ['befunde', 'Forschungsbuch', malBefunde], ...(T0?.arbeit ? [['thesen', 'Thesen', malThesen]] : []), ['koerper', 'Körper', (f) => import('./koerper.js').then((m) => m.male(f, { app, S, zuSeite, raum }))]], { beimSchliessen: () => { blatt?.schliesse(); raum._koerper?.(); } });
  await raum.oeffne(reiter && (reiter !== 'thesen' || T0?.arbeit) ? reiter : 'seiten'); if (seite) zuSeite(seite); return raum;
}
