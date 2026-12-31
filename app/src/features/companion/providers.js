// Wer spricht? Drei Quellen, in dieser Reihenfolge:
//   claude     in der Claude-App: Die Seite fragt Claude (Fähigkeit "sample"), auf Wunsch mit Websuche und Quellen.
//   endpoint   gehostet mit eigenem Dienst: CONFIG.companion.endpoint bekommt { prompt, lang } und antwortet { text }.
//   wikipedia  gehostet ohne eigenen Dienst: Artikel rund um den Standpunkt (Text CC BY-SA, mit Link).
//   local      immer: ein paar Sätze nur aus den Kartendaten – keine KI, kein Netz.

import { CONFIG } from '../../config.js';
import { host } from '../../platform/host.js';
import { t } from '../../ui/i18n.js';

const RULES = {
  de: `Du bist der Reisebegleiter in TERRA, einer 3D-Welt aus echten Geodaten. Die Person steht als Avatar an dem Ort, den die Daten unten beschreiben, und möchte verstehen, wo sie ist.
Sprich sie mit du an. Antworte in 3 bis 5 Sätzen, als stündest du neben ihr: was diesen Ort ausmacht, was man von hier sieht, ein Stück Geschichte oder eine Besonderheit. Nutze die Namen aus "nearby" mit Richtung und ungefährer Entfernung, wenn du etwas Verlässliches dazu weißt.
Sag nur, was du sicher weißt. Weißt du zu einem Namen nichts Verlässliches, lass ihn weg, statt zu raten; zu kleinen Läden und Lokalen erfinde nichts. Keine Aufzählung, keine Überschrift, kein Markdown, keine Emojis.
Uhrzeit, Sonnenstand und Wetter gelten in der Simulation; "measured": false heißt, das Wetter ist gespielt.`,
  en: `You are the travel companion in TERRA, a 3D world built from real geodata. The person stands as an avatar at the place described by the data below and wants to understand where they are.
Answer in 3 to 5 sentences, as if you stood next to them: what defines this place, what can be seen from here, a piece of history or something special. Use the names in "nearby" with direction and rough distance when you know something reliable about them.
Only say what you are sure of. If you know nothing reliable about a name, leave it out instead of guessing; invent nothing about small shops and restaurants. No lists, no headings, no Markdown, no emojis.
Time, sun and weather are those of the simulation; "measured": false means the weather is staged.`,
};

function prompt(ctx, lang, question) {
  const ask = question
    ? (lang === 'de' ? `Frage der Person: ${question}\nBeantworte sie in höchstens 5 Sätzen und mit Bezug auf diesen Ort.` : `The person asks: ${question}\nAnswer in at most 5 sentences, with reference to this place.`)
    : (lang === 'de' ? 'Erzähl mir, wo ich hier bin.' : 'Tell me where I am.');
  return `${RULES[lang] || RULES.en}\n\nDaten / data:\n${JSON.stringify(ctx)}\n\n${ask}`;
}

/** Claude in der Einbettung. */
async function claudeProvider() {
  const sample = await host.capability('sample');
  if (!sample) return null;
  let search = false;
  try { search = !!(await sample.limits?.())?.webSearch; } catch { /* dann ohne Suche */ }
  return {
    id: 'claude', chat: true, search,
    async ask({ ctx, lang, question, history = [], verify = false, onText, signal }) {
      const messages = history.length
        ? [...history, { role: 'user', content: question || (lang === 'de' ? 'Erzähl mir mehr über diesen Ort, ohne dich zu wiederholen.' : 'Tell me more about this place without repeating yourself.') }]
        : [{ role: 'user', content: prompt(ctx, lang, question) }];
      const res = await sample(messages, { onText: onText ? ({ text }) => onText(text) : undefined, signal, cache: false, ...(verify && search ? { webSearch: true } : {}) });
      return { text: res.text, sources: (res.sources || []).filter((s) => /^https:\/\//.test(s.url || '')), messages: [...messages, { role: 'assistant', content: res.text }], note: t('guideAiNote') };
    },
  };
}

/** Eigener Dienst hinter der gehosteten App. */
function endpointProvider() {
  const url = CONFIG.companion?.endpoint;
  if (!url) return null;
  return {
    id: 'endpoint', chat: true, search: false,
    async ask({ ctx, lang, question, signal }) {
      const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: prompt(ctx, lang, question), lang }), signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      return { text: String(json.text || ''), sources: [], note: t('guideAiNote') };
    },
  };
}

/** Wikipedia-Artikel in der Nähe: der nächste als Text, die anderen zur Auswahl. */
function wikipediaProvider() {
  if (host.embedded || CONFIG.companion?.wikipedia === false) return null;
  return {
    id: 'wikipedia', chat: false, search: false,
    async ask({ ctx, lang, signal, pick = 0 }) {
      if (ctx.scene !== 'earth') return null;
      const radius = ctx.heightAboveGround > 300 ? 10000 : 1500;
      const base = `https://${lang === 'de' ? 'de' : 'en'}.wikipedia.org/w/api.php`;
      const url = `${base}?action=query&format=json&origin=*&generator=geosearch&ggscoord=${ctx.lat}%7C${ctx.lon}&ggsradius=${radius}&ggslimit=8`
        + '&prop=extracts%7Cinfo&exintro=1&explaintext=1&exsentences=4&exlimit=8&inprop=url';
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const pages = Object.values((await res.json()).query?.pages || {}).filter((p) => p.extract).sort((a, b) => (a.index || 0) - (b.index || 0));
      if (!pages.length) return null;
      const page = pages[Math.min(pick, pages.length - 1)];
      return {
        text: page.extract.trim(), title: page.title,
        sources: /^https:\/\//.test(page.fullurl || '') ? [{ url: page.fullurl, title: `${page.title} – Wikipedia` }] : [],
        choices: pages.map((p, i) => ({ title: p.title, pick: i })),
        note: t('guideWikiNote'),
      };
    },
  };
}

/** Nur aus den Kartendaten: wo, was ringsum, wie spät, welches Wetter. */
const localProvider = {
  id: 'local', chat: false, search: false,
  async ask({ ctx, lang }) {
    const de = lang === 'de';
    if (ctx.scene === 'space') return { text: de ? `Du bist im All, den Blick auf ${ctx.focusName} gerichtet.` : `You are in space, looking at ${ctx.focusName}.`, sources: [], note: t('guideLocalNote') };
    if (ctx.scene === 'orbit') return { text: de ? 'Du schwebst über der Erde. Wähle einen Ort und tauch ein.' : 'You are floating above the Earth. Pick a place and dive in.', sources: [], note: t('guideLocalNote') };
    const s = [];
    const town = ctx.town || ctx.place;
    const where = ctx.district && town ? (de ? `${town}, im Viertel ${ctx.district}` : `${town}, in the ${ctx.district} quarter`) : (ctx.district || town || '');
    if (ctx.heightAboveGround > 40) s.push(de ? `Du fliegst ${ctx.heightAboveGround} m über ${where || 'dem Land'} und blickst nach ${ctx.lookingTowards}.` : `You are flying ${ctx.heightAboveGround} m above ${where || 'the land'}, looking ${ctx.lookingTowards}.`);
    else s.push(de ? `Du bist in ${where || 'der Gegend'}${ctx.street ? ` (${ctx.street})` : ''} und blickst nach ${ctx.lookingTowards}.` : `You are in ${where || 'the area'}${ctx.street ? `, on ${ctx.street}` : ''}, facing ${ctx.lookingTowards}.`);
    const near = ctx.nearby.slice(0, 4).map((n) => (de ? `${n.name} (${n.meters} m, ${n.direction})` : `${n.name} (${n.meters} m, ${n.direction})`));
    if (near.length) s.push(de ? `In der Nähe: ${near.join('; ')}.` : `Nearby: ${near.join('; ')}.`);
    const sun = ctx.sunAltitudeDeg;
    const light = sun > 8 ? (de ? 'die Sonne steht am Himmel' : 'the sun is up') : sun > -1 ? (de ? 'die Sonne steht tief' : 'the sun is low') : sun > -8 ? (de ? 'es dämmert' : 'it is twilight') : (de ? 'es ist Nacht' : 'it is night');
    const wx = t('wx_' + ctx.weather.kind);
    s.push(de ? `Es ist ${ctx.localTime} Ortszeit, ${light}; das Wetter: ${wx}${ctx.weather.measured ? '' : ' (gespielt)'}.` : `It is ${ctx.localTime} local time, ${light}; the weather: ${wx}${ctx.weather.measured ? '' : ' (staged)'}.`);
    return { text: s.join(' '), sources: [], note: t('guideLocalNote') };
  },
};

/** Liefert die verfügbaren Quellen, die beste zuerst. */
export async function loadProviders() {
  const list = [await claudeProvider(), endpointProvider(), wikipediaProvider(), localProvider];
  return list.filter(Boolean);
}
