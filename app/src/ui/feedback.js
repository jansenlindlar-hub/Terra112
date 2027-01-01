// Kleine Rückmeldungen: kurze Hinweise (Toast) und der Schleier zwischen
// Orbit und Welt, der zugleich die Ankunft ankündigt.

const $ = (id) => document.getElementById(id);
let toastTimer = 0, knopfBis = 0, danach = null;

/** @param {{ label: string, run: () => void }} [action] ein Knopf hinter dem Hinweis */
export function toast(text, ms = 3200, action = null) {
  const el = $('toast');
  // Ein Hinweis mit Knopf (neue Fassung, neue Bildstufe) steht seine Zeit über: Ein gewöhnlicher Satz kommt erst danach, sonst wäre der Knopf weg, bevor ihn jemand gesehen hat
  if (!action && !el.hidden && performance.now() < knopfBis) { danach = [text, ms, performance.now()]; return; }
  knopfBis = action ? performance.now() + ms : 0;
  el.textContent = text;
  if (action) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'toast-act'; b.textContent = action.label;
    b.addEventListener('click', () => { toastWeg(); action.run(); });
    el.append(' ', b);
  }
  el.hidden = false;
  // Animation neu anstoßen
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    const d = danach; toastWeg();
    if (d && performance.now() - d[2] < 8000) toast(d[0], d[1]);   // was länger her ist, passt nicht mehr zu dem, was gerade zu sehen ist
  }, ms);
}

/** Nimmt einen stehenden Hinweis weg, etwa wenn sich das Menü darüberlegt */
export function toastWeg() { clearTimeout(toastTimer); knopfBis = 0; danach = null; const el = $('toast'); if (el) el.hidden = true; }

export const veil = {
  el: null,
  /** Schleier zeigen; kicker/name/meta sind optional. */
  show({ kicker = '', name = '', meta = '', boot = false } = {}) {
    const el = this.el || (this.el = $('veil'));
    el.classList.toggle('is-boot', boot);
    $('veil-kicker').textContent = kicker;
    $('veil-name').textContent = name;
    $('veil-meta').textContent = meta;
    el.classList.add('is-on');
    return new Promise((r) => setTimeout(r, 720));
  },
  hide() {
    const el = this.el || (this.el = $('veil'));
    el.classList.remove('is-on');
    return new Promise((r) => setTimeout(r, 720));
  },
  get visible() { return (this.el || $('veil')).classList.contains('is-on'); },
};

/** Farbe des Himmels am Ort in die Oberfläche tragen (CSS-Variable --sky). */
export function setSkyTint(color) {
  // color: THREE.Color (linear) → sRGB-Hex
  document.documentElement.style.setProperty('--sky', '#' + color.getHexString());
}
