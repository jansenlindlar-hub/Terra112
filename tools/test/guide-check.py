# Reisebegleiter: Kartendaten (ohne Netz), Wikipedia (nachgestellte Antwort), Claude (nachgestellte Fähigkeit).
from common import *
import os
Q = os.environ.get('Q', 'medium')
URL = BASE + f'&q={Q}&rings=1,0'
OPEN = "(async () => { const c = __terra.features.companion; __terra.immersion.wake(30); c.card.hidden = false; await c.ask({}); __terra.step(0.02); return { providers: c.providers.map(p => p.id), src: c.src.textContent, text: c.text.textContent.slice(0, 330), note: c.note.textContent, buttons: [...c.row.querySelectorAll('button')].filter(b => !b.hidden).map(b => b.textContent), ask: !c.form.hidden, choices: c.choices.children.length, links: c.links.children.length }; })()"
STEPS = WAIT + [
  sun(12, False), run(3, 0.3), view(60, -40, 0, 0.6, 0.1, 5, 'walk'), run(3, 0.05),
  ('js', OPEN), ('shot', f'shots/guide-{Q}-local.jpg'),
  ('js', """(() => { const of = window.fetch; window.fetch = (u, o) => String(u).includes('wikipedia.org') ? Promise.resolve(new Response(JSON.stringify({ query: { pages: {
      1: { index: 1, title: 'Rathaus (Zürich)', extract: 'Das Zürcher Rathaus steht am Limmatquai mitten in der Altstadt. Es wurde von 1694 bis 1698 erbaut und ist Sitz des Kantonsrats.', fullurl: 'https://de.wikipedia.org/wiki/Rathaus_(Z%C3%BCrich)' },
      2: { index: 2, title: 'Limmatquai', extract: 'Der Limmatquai ist eine Strasse am rechten Ufer der Limmat.', fullurl: 'https://de.wikipedia.org/wiki/Limmatquai' } } } }))) : of(u, o); window.__wikiUrl = null; const f2 = window.fetch; window.fetch = (u, o) => { if (String(u).includes('wikipedia.org')) window.__wikiUrl = String(u); return f2(u, o); }; return 'Wikipedia nachgestellt'; })()"""),
  ('js', OPEN), ('js', "window.__wikiUrl"), ('shot', f'shots/guide-{Q}-wiki.jpg'),
  ('js', """(async () => { const m = await import('/src/platform/host.js'); window.__asked = [];
      const fake = Object.assign(async (input, opts = {}) => { window.__asked.push({ n: Array.isArray(input) ? input.length : 1, first: (Array.isArray(input) ? input[0].content : input), search: !!opts.webSearch }); opts.onText?.({ text: 'Thinking...' });
        return { text: 'Du stehst am Limmatquai in der Zürcher Altstadt. Gleich vor dir, etwa 60 Meter nach Nordosten, steht das barocke Rathaus direkt über der Limmat. Auf der anderen Flussseite siehst du die Türme der Altstadtkirchen.', truncated: false, sources: opts.webSearch ? [{ url: 'https://www.stadt-zuerich.ch/', title: 'Stadt Zürich' }] : [] }; }, { limits: async () => ({ webSearch: true }) });
      const speak = []; m.host.capability = async (n) => n === 'sample' ? fake : n === 'tts' ? { speak: async (t, o) => { speak.push([t.length, o.language]); }, stop() {} } : null; window.__spoken = speak;
      return await __terra.features.companion.reload(); })()"""),
  ('js', OPEN), ('shot', f'shots/guide-{Q}-claude.jpg'),
  ('js', "(async () => { const c = __terra.features.companion; await c.ask({ verify: true }); const afterVerify = { links: c.links.children.length, href: c.links.querySelector('a')?.href }; c.speak.click(); await new Promise(r => setTimeout(r, 50)); const ctx = JSON.parse(window.__asked[0].first.split('Daten / data:\\n')[1].split('\\n\\n')[0]); return { afterVerify, asked: window.__asked.map(a => [a.n, a.search]), spoken: window.__spoken, ctx }; })()"),
]
