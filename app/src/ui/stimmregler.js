// Der Regler für die Lautstärke der Stimmen: Menschen, Wesen und GENESIS, unabhängig von Musik und Umgebung. Er steht in den
// Einstellungen der App und auf der Seite von GENESIS. Beim Loslassen kommt eine Hörprobe.

import { t } from './i18n.js';

/** @returns {HTMLElement} Feld mit Beschriftung, Schieber und Erklärung */
export function stimmRegler(app) {
  const s = app.settings, id = `stimmregler-${++nr}`, feld = document.createElement('div'), name = document.createElement('label'), wert = document.createElement('b'), i = document.createElement('input'), info = document.createElement('small');
  feld.className = 'field'; name.htmlFor = id; name.append(`${t('voiceLevel')}: `, wert); info.className = 'muted'; info.textContent = t('voiceLevelInfo');
  Object.assign(i, { type: 'range', id, min: '0', max: '200', step: '10' }); i.value = String(Math.round((s.stimme ?? 1) * 100)); i.dataset.regler = 'stimme';
  const zeig = () => { wert.textContent = `${i.value} %`; }; zeig();
  i.addEventListener('input', () => { zeig(); s.stimme = Number(i.value) / 100; app.sound.stimmLaut(s.stimme); });
  i.addEventListener('change', () => { app.saveSettings(); app.genesis?.spiel?.stimmProbe?.(); });
  feld.append(name, i, info); return feld;
}
let nr = 0;
