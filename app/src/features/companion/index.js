// Reisebegleiter: ein Knopf, eine Stimme. Wer ihn antippt, bekommt in ein paar Sätzen erklärt, wo er gerade
// steht – aus dem, was TERRA über den Ort weiß (context.js), gesprochen von der besten verfügbaren Quelle
// (providers.js): Claude in der Claude-App, ein eigener Dienst oder Wikipedia beim Hosten, sonst die Kartendaten.
// Der Begleiter redet nie von selbst und nie über den echten Standort der Person.

import { extendStrings, t, getLanguage } from '../../ui/i18n.js';
import { host } from '../../platform/host.js';
import { buildContext } from './context.js';
import { loadProviders } from './providers.js';

extendStrings({
  de: {
    guide: 'Begleiter', guideOpen: 'Erzähl mir, wo ich bin', guideClose: 'Begleiter schließen', guideThinking: 'Ich schaue mich um …',
    guideMore: 'Mehr erzählen', guideNext: 'Nächster Artikel', guideSpeak: 'Vorlesen', guideStop: 'Stopp', guideVerify: 'Mit Quellen prüfen',
    guidePlaceholder: 'Frag etwas zu diesem Ort', guideSend: 'Fragen',
    guideAiNote: 'Antwort von Claude. KI-Texte können sich irren.', guideWikiNote: 'Text aus Wikipedia, Lizenz CC BY-SA 4.0.', guideLocalNote: 'Aus den Kartendaten von OpenStreetMap, ohne KI.',
    guideSrc_claude: 'Claude', guideSrc_endpoint: 'KI', guideSrc_wikipedia: 'Wikipedia', guideSrc_local: 'Kartendaten',
    guideLater: 'Gerade sind zu viele Fragen unterwegs. Versuch es gleich noch einmal.', guideFallback: 'Die Antwort kam nicht an. Das weiß die Karte:',
  },
  en: {
    guide: 'Companion', guideOpen: 'Tell me where I am', guideClose: 'Close companion', guideThinking: 'Looking around …',
    guideMore: 'Tell me more', guideNext: 'Next article', guideSpeak: 'Read aloud', guideStop: 'Stop', guideVerify: 'Check with sources',
    guidePlaceholder: 'Ask about this place', guideSend: 'Ask',
    guideAiNote: 'Answer by Claude. AI text can be wrong.', guideWikiNote: 'Text from Wikipedia, licence CC BY-SA 4.0.', guideLocalNote: 'From OpenStreetMap map data, no AI.',
    guideSrc_claude: 'Claude', guideSrc_endpoint: 'AI', guideSrc_wikipedia: 'Wikipedia', guideSrc_local: 'Map data',
    guideLater: 'Too many questions at once. Try again in a moment.', guideFallback: 'The answer did not arrive. This is what the map knows:',
  },
});

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/** Vorlesen: Claude-Stimme in der Einbettung, sonst die Sprachausgabe des Geräts. */
async function loadVoice() {
  const tts = await host.capability('tts');
  if (tts) {
    return {
      speak: (text, lang) => tts.speak(text.slice(0, 1990), { language: lang }),
      stop: () => { try { tts.stop(); } catch { /* still */ } },
    };
  }
  const synth = globalThis.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return null;
  return {
    speak: (text, lang) => new Promise((resolve, reject) => {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'de' ? 'de-DE' : 'en-US';
      u.onend = resolve; u.onerror = reject;
      synth.speak(u);
    }),
    stop: () => synth.cancel(),
  };
}

class Companion {
  constructor(app) {
    this.app = app;
    this.providers = [];
    this.voice = null;
    this.ready = this.reload();
    this.state = null;      // letzte Antwort: { provider, text, messages, pick, choices }
    this._abort = null;
    this._speaking = false;
    this._build();
  }

  /** Quellen (neu) bestimmen. Läuft im Hintergrund, der Knopf wartet darauf. */
  async reload() {
    [this.providers, this.voice] = await Promise.all([loadProviders(), loadVoice()]);
    return this.providers.map((p) => p.id);
  }

  _build() {
    this.button = el('button', { id: 'btn-guide', className: 'round', type: 'button' });
    this.button.setAttribute('aria-label', t('guideOpen'));
    this.button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 6h15v9.5H12l-4.2 3.4v-3.4H4.5z"/><path d="M12 8.3l.9 1.6 1.6.9-1.6.9-.9 1.6-.9-1.6-1.6-.9 1.6-.9z"/></svg>';
    document.querySelector('#hud .actions')?.prepend(this.button);

    this.who = el('span', { className: 'guide-who', textContent: t('guide') });
    this.src = el('span', { className: 'guide-src' });
    const close = el('button', { className: 'guide-x', type: 'button', textContent: '×' });
    close.setAttribute('aria-label', t('guideClose'));
    this.text = el('p', { className: 'guide-text' });
    this.choices = el('div', { className: 'guide-choices' });
    this.links = el('div', { className: 'guide-links' });
    this.more = el('button', { type: 'button' });
    this.speak = el('button', { type: 'button' });
    this.verify = el('button', { type: 'button', textContent: t('guideVerify') });
    this.row = el('div', { className: 'guide-row' }, this.more, this.speak, this.verify);
    this.input = el('input', { type: 'text', maxLength: 240, placeholder: t('guidePlaceholder'), enterKeyHint: 'send', autocomplete: 'off' });
    this.input.setAttribute('aria-label', t('guidePlaceholder'));
    this.form = el('form', { className: 'guide-ask' }, this.input, el('button', { type: 'submit', textContent: t('guideSend') }));
    this.note = el('p', { className: 'guide-note' });
    this.card = el('section', { id: 'guide', className: 'guide', hidden: true }, el('header', {}, this.who, this.src, close), this.text, this.choices, this.links, this.row, this.form, this.note);
    this.card.setAttribute('aria-live', 'polite');
    document.getElementById('hud').append(this.card);

    this.button.addEventListener('click', () => (this.card.hidden ? this.open() : this.close()));
    close.addEventListener('click', () => this.close());
    this.more.addEventListener('click', () => this.ask({ more: true }));
    this.verify.addEventListener('click', () => this.ask({ verify: true }));
    this.speak.addEventListener('click', () => (this._speaking ? this._hush(true) : this._read()));
    this.form.addEventListener('submit', (e) => { e.preventDefault(); const q = this.input.value.trim(); if (q) { this.input.value = ''; this.input.blur(); this.ask({ question: q }); } });
    // Tippen im Feld darf die Figur nicht bewegen (die Steuerung hört auf dieselben Tasten).
    for (const type of ['keydown', 'keyup']) this.input.addEventListener(type, (e) => e.stopPropagation());
  }

  open() {
    // In der Claude-App kann die Verbindung zu Claude etwas brauchen: beim Öffnen noch einmal nachsehen.
    if (host.embedded && !this.providers.some((p) => p.id === 'claude')) this.ready = this.reload();
    this.card.hidden = false; this.app.immersion?.wake(6); this.ask({});
  }

  close() { this._abort?.abort(); this._hush(); this.card.hidden = true; }

  /** Fragt die beste Quelle; scheitert sie, antwortet die nächste. */
  async ask({ question = null, more = false, verify = false } = {}) {
    await this.ready;
    this._abort?.abort();
    const ctrl = (this._abort = new AbortController());
    this._hush();
    const lang = getLanguage() === 'de' ? 'de' : 'en';
    const ctx = buildContext(this.app, lang);
    const prev = this.state;
    this._paint({ text: t('guideThinking'), busy: true });
    let lead = '';
    for (const provider of this.providers) {
      // "Mehr" und "prüfen" knüpfen an die letzte Antwort derselben Quelle an.
      const same = prev && prev.provider === provider.id;
      try {
        const res = await provider.ask({
          ctx, lang, question, signal: ctrl.signal, verify,
          history: same && (more || verify || question) ? prev.messages || [] : [],
          question: verify ? (lang === 'de' ? 'Prüfe deine letzte Antwort mit einer Websuche und korrigiere sie, wenn nötig. Antworte wieder in wenigen Sätzen.' : 'Check your last answer with a web search and correct it if needed. Answer in a few sentences again.') : question,
          pick: same && more ? (prev.pick || 0) + 1 : 0,
          onText: (text) => { if (!ctrl.signal.aborted) this.text.textContent = text; },
        });
        if (ctrl.signal.aborted) return null;
        if (!res || !res.text) continue;
        this.state = { provider: provider.id, text: res.text, messages: res.messages || null, pick: same && more ? (prev.pick || 0) + 1 : 0, choices: res.choices || null };
        this._paint({ ...res, text: lead ? `${lead} ${res.text}` : res.text, provider });
        if (this.app.settings.guideVoice) this._read();
        return this.state;
      } catch (err) {
        if (ctrl.signal.aborted) return null;
        if (err?.code === 'rate_limited') { this._paint({ text: t('guideLater') }); return null; }
        if (provider.id !== 'local') lead = t('guideFallback');
        console.info('[terra] Begleiter: Quelle fällt aus –', provider.id, err?.code || err?.message || err);
      }
    }
    return null;
  }

  _paint({ text, provider = null, sources = [], choices = null, note = '', busy = false }) {
    this.text.textContent = text;
    this.card.classList.toggle('is-busy', busy);
    this.src.textContent = provider ? t('guideSrc_' + provider.id) : '';
    this.note.textContent = note;
    this.links.replaceChildren(...sources.slice(0, 5).map((s) => el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', textContent: s.title || s.url })));
    this.choices.replaceChildren(...(choices || []).slice(0, 6).map((c) => {
      const b = el('button', { type: 'button', textContent: c.title });
      b.classList.toggle('is-on', c.pick === (this.state?.pick || 0));
      b.addEventListener('click', () => { this.state = { ...this.state, pick: c.pick - 1 }; this.ask({ more: true }); });
      return b;
    }));
    const p = provider;
    this.row.hidden = busy || !p;
    this.more.hidden = !p || p.id === 'local';
    this.more.textContent = p?.id === 'wikipedia' ? t('guideNext') : t('guideMore');
    this.verify.hidden = !p?.search;
    this.speak.hidden = !this.voice;
    this.speak.textContent = this._speaking ? t('guideStop') : t('guideSpeak');
    this.form.hidden = busy || !p?.chat;
  }

  _read() {
    if (!this.voice || !this.state?.text) return;
    this._speaking = true; this.speak.textContent = t('guideStop');
    const done = () => { this._speaking = false; this.speak.textContent = t('guideSpeak'); };
    Promise.resolve(this.voice.speak(this.state.text, getLanguage() === 'de' ? 'de' : 'en')).then(done, done);
    // Wer einmal vorlesen lässt, bekommt die nächsten Antworten auch vorgelesen – bis er "Stopp" drückt.
    if (!this.app.settings.guideVoice) { this.app.settings.guideVoice = true; this.app.saveSettings(); }
  }

  /** Vorlesen beenden. Von Hand gestoppt (user) endet auch das selbstständige Vorlesen künftiger Antworten. */
  _hush(user = false) {
    if (!this._speaking) return;
    this.voice?.stop();
    this._speaking = false; this.speak.textContent = t('guideSpeak');
    if (user) { this.app.settings.guideVoice = false; this.app.saveSettings(); }
  }
}

export async function install(app) {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./companion.css', import.meta.url).href }));
  return new Companion(app);
}
