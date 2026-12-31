// Host-Adapter: Wo läuft TERRA gerade? Als installierte PWA, im Browser, in
// einer nativen Hülle (Capacitor) oder eingebettet als Claude-Artefakt.
// Alles Plattform-Spezifische (Dateien sichern, teilen, Standort) geht durch
// diese eine Datei – der Rest der App bleibt plattformneutral.

const claude = globalThis.claude && typeof globalThis.claude.use === 'function' ? globalThis.claude : null;

export const host = {
  /** Eingebettet als Claude-Artefakt: kein Netz zu fremden Servern, kein Service Worker. */
  embedded: !!claude,
  standalone: !!(globalThis.matchMedia?.('(display-mode: standalone)').matches || globalThis.matchMedia?.('(display-mode: fullscreen)').matches || navigator.standalone),
  native: !!globalThis.Capacitor,

  /** Fähigkeit der Einbettung anfordern (null, wenn es sie nicht gibt). */
  async capability(name) {
    if (!claude) return null;
    try {
      return await Promise.race([claude.use(name), new Promise((r) => setTimeout(() => r(null), 8000))]);
    } catch { return null; }
  },

  get canShareFiles() {
    return !claude && typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
  },

  /** Teilt ein Bild über das Teilen-Menü des Systems. */
  async shareImage(blob, filename, text) {
    const file = new File([blob], filename, { type: blob.type });
    if (!navigator.canShare?.({ files: [file] })) return false;
    try { await navigator.share({ files: [file], title: 'TERRA', text }); return true; }
    catch (err) { return err?.name === 'AbortError'; }
  },

  /** Sichert eine Datei auf dem Gerät. Gibt 'saved' | 'declined' | 'unavailable' zurück. */
  async saveFile(blob, filename) {
    if (claude) {
      const downloads = await this.capability('downloads');
      if (!downloads) return 'unavailable';
      try { await downloads.save({ filename, data: blob }); return 'saved'; }
      catch (err) { return err?.code === 'declined' ? 'declined' : 'unavailable'; }
    }
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      return 'saved';
    } catch { return 'unavailable'; }
  },

  /** Standort des Geräts (nur auf ausdrücklichen Wunsch). */
  locate() {
    return new Promise((resolve, reject) => {
      if (claude || !navigator.geolocation) { reject(new Error('unavailable')); return; }
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
        (e) => reject(e), { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 },
      );
    });
  },

  get canLocate() { return !claude && !!navigator.geolocation; },

  /** Zustand über ein Neuladen der Einbettung retten (neue Artefakt-Version). */
  hot: {
    snapshot(fn) { try { claude?.hot?.snapshot?.(fn); } catch { /* nicht verfügbar */ } },
    /** Löst sich mit dem geretteten Zustand auf (oder null). */
    restore() {
      return new Promise((resolve) => {
        try {
          const hot = claude?.hot;
          if (!hot) { resolve(null); return; }
          if (typeof hot.ready === 'function') {
            let done = false;
            hot.ready((d) => { done = true; resolve(d || null); });
            setTimeout(() => { if (!done) resolve(hot.data ?? null); }, 1200);
          } else resolve(hot.data ?? null);
        } catch { resolve(null); }
      });
    },
  },

  vibrate(ms) { try { navigator.vibrate?.(ms); } catch { /* egal */ } },
};
