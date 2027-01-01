// Texte der Oberfläche. Deutsch ist die Ausgangssprache; Englisch folgt der
// Systemsprache. Weitere Sprachen: einfach ein weiteres Wörterbuch ergänzen.

const de = {
  tagline: 'Die Erde, jetzt.',
  searchPlaceholder: 'Wohin?',
  searchGo: 'Suchen',
  moodsLabel: 'Der Sonne nach',
  sunrise: 'Sonnenaufgang', golden: 'Goldene Stunde', blue: 'Blaue Stunde', night: 'Nacht', random: 'Irgendwohin', here: 'Mein Standort',
  recent: 'Deine Orte',
  recentEmpty: 'Hier sammeln sich die Orte, an denen du warst.',
  land: 'Hier landen',
  bundled: 'ohne Netz verfügbar',
  noResults: 'Kein Ort gefunden. Versuch es mit einem anderen Namen oder mit Koordinaten wie 47.37, 8.54.',
  searching: 'Suche …',
  offlinePreview: 'Diese Vorschau läuft ohne Netzzugang: Zürich ist mitgeliefert, mit vereinfachtem Relief. Die ganze Erde lädt in der installierten App.',
  offline: 'Keine Verbindung zu den Geodaten. Mitgelieferte und schon besuchte Orte funktionieren weiter.',
  previewOnly: 'In dieser Vorschau ist nur Zürich mitgeliefert. Jeder andere Ort lädt in der installierten App.',
  packsHeading: 'Mitgelieferte Orte',
  noData: 'Für diesen Ort sind keine Geodaten erreichbar. Sobald wieder Netz da ist, füllt sich die Welt.',
  arriving: 'Anflug auf',
  localTime: 'Ortszeit', solarTime: 'Ortszeit, geschätzt',
  jump: 'Springen', openWing: 'Segel öffnen', landNow: 'Landen', keepFlying: 'Weiterfliegen',
  orbit: 'Orbit', clouds: 'Wolken', roofs: 'Dächer', groundLevel: 'Boden',
  toCosmos: 'In den Kosmos', backToEarth: 'Zurück zur Erde', scaleLadder: 'Maßstab', timeLapse: 'Zeitraffer',
  rungEarth: 'Erde', rungMoon: 'Erde und Mond', rungInner: 'Inneres Sonnensystem', rungOuter: 'Sonnensystem', rungStars: 'Nachbarsterne',
  rungGalaxy: 'Milchstraße', rungGroup: 'Lokale Gruppe', rungClusters: 'Galaxienhaufen', rungUniverse: 'Beobachtbares Universum',
  speedNow: 'Jetzt', speedHour: '1 Std/s', speedDay: '1 Tag/s', speedMonth: '1 Monat/s', speedYear: '1 Jahr/s',
  fromEarth: 'von der Erde', lightTakes: 'Licht braucht', unitMioKm: 'Mio. km', unitAU: 'AE', unitLY: 'Lichtjahre', unitKLY: 'Tsd. Lichtjahre',
  unitMLY: 'Mio. Lichtjahre', unitGLY: 'Mrd. Lichtjahre', unitDays: 'Tage', unitYears: 'Jahre', unitKYears: 'Tsd. Jahre', unitMYears: 'Mio. Jahre', unitGYears: 'Mrd. Jahre',
  cosmosHint: 'Zieh die Finger zusammen, um weiter hinauszufliegen.',
  edgeDistance: 'Rand des Beobachtbaren: 46,5 Mrd. Lichtjahre', oldestLight: 'Ältestes Licht: 13,8 Mrd. Jahre unterwegs', todayDistance: 'Heutiger Abstand – der Raum dehnt sich',
  toOrbit: 'Zum Orbit', menu: 'Menü', lantern: 'Licht setzen', postcard: 'Postkarte',
  hintGlobe: 'Dreh den Globus und tippe auf einen Ort.',
  hintMove: 'Links ziehen: gehen. Rechts ziehen: umsehen.',
  hintMoveDesktop: 'W A S D: gehen. Ziehen: umsehen. Leertaste: springen. E und Q: steigen und sinken.',
  hintRail: 'Die Höhenleiste rechts nach oben schieben: aufsteigen und gleiten.',
  hintOrbit: 'Ganz oben auf der Leiste wartet der Orbit.',
  lanternTitle: 'Ein Licht für diesen Ort',
  lanternPlaceholder: 'Ein Gedanke, ein Gruß, ein Datum …',
  lanternPlace: 'Licht setzen',
  lanternPlaced: 'Dein Licht bleibt hier.',
  cancel: 'Abbrechen', close: 'Schließen', remove: 'Entfernen', save: 'Sichern', share: 'Teilen',
  postcardTitle: 'Postkarte',
  postcardSaved: 'Postkarte gesichert.',
  postcardHold: 'Bild gedrückt halten, um es zu sichern.',
  tabJournal: 'Tagebuch', tabLight: 'Licht & Zeit', tabWanderer: 'Wanderer', tabSettings: 'Einstellungen', tabAbout: 'Über TERRA',
  statsWalk: 'zu Fuß', statsGlide: 'im Wind', statsPlaces: 'Orte', statsLights: 'Lichter',
  journalEmpty: 'Noch keine Reise. Dreh den Globus und tippe auf einen Ort.',
  lightsHeading: 'Deine Lichter',
  travel: 'Hinreisen',
  timeNow: 'Jetzt', timeLive: 'Echtzeit', timeBack: 'Zurück zu jetzt',
  timeLabel: 'Tageszeit verschieben',
  liveWeather: 'Echtes Wetter am Ort',
  sunLine: 'Sonne {alt}° {updown} dem Horizont, Richtung {dir}',
  above: 'über', below: 'unter',
  moonLine: 'Mond zu {pct} % beleuchtet',
  weatherUnknown: 'Wetter unbekannt',
  wx_clear: 'klar', wx_partly: 'leicht bewölkt', wx_overcast: 'bedeckt', wx_fog: 'Nebel', wx_sea: 'Nebelmeer', wx_drizzle: 'Niesel', wx_rain: 'Regen', wx_snow: 'Schnee', wx_storm: 'Gewitter',
  yourName: 'Dein Name', namePlaceholder: 'So sehen dich andere',
  cloakColor: 'Farbe des Umhangs',
  quality: 'Bildqualität', q_auto: 'Automatisch', q_low: 'Sparsam', q_medium: 'Ausgewogen', q_high: 'Hoch', q_max: 'Höchste',
  neuHoechste: 'Neu: Bildstufe „Höchste“. So scharf und reich wie möglich, wenn nötig mit 30 statt 60 Bildern je Sekunde.', neuHoechsteAn: 'Einschalten',
  q_maxInfo: 'Höchste: so scharf und reich wie möglich. Wenn nötig mit 30 statt 60 Bildern je Sekunde.', q_vorsicht: 'TERRA wurde heute unerwartet beendet und spart darum Speicher, wo man es nicht sieht. Deine Stufe bleibt.',
  reportCopy: 'Gerätebericht kopieren', reportCopied: 'Kopiert. Du kannst ihn jetzt einfügen.', reportInfo: 'Tempo, Speicher und Abbrüche auf diesem Gerät. Kein Name, kein Standort. Er geht nur dorthin, wo du ihn einfügst.',
  sound: 'Klang', language: 'Sprache', voiceLevel: 'Lautstärke der Stimmen', voiceLevelInfo: 'Menschen, Wesen und GENESIS. Beim Loslassen hörst du eine Probe.',
  voiceKind: 'Art der Stimme', vk_auto: 'Neu', vk_natur: 'Besonders natürlich', vk_frueher: 'Wie früher',
  voiceKindInfo: 'Neu: schnell, mit Stimmungen, für jedes Gerät. Wie früher: die Stimmen bis Version 0.22. Sie liegen in einer eigenen Datei; fehlt sie, spricht die neue.', voiceKindInfoPC: 'Neu: schnell, mit Stimmungen. Besonders natürlich: braucht einen kräftigen Computer und beginnt etwas später. Wie früher: die Stimmen bis Version 0.22. Beide liegen in einer eigenen Datei; fehlt sie, spricht die neue.',
  storage: 'Offline-Speicher', storageInfo: 'Besuchte Orte bleiben auf diesem Gerät gespeichert.',
  clearTiles: 'Kacheln löschen', clearTraces: 'Lichtspuren löschen', cleared: 'Gelöscht.',
  tilesStat: '{n} Kacheln geladen ({pack} mitgeliefert, {cache} aus dem Speicher, {net} aus dem Netz)',
  aboutText: 'TERRA zeigt jeden Ort so, wie er jetzt ist: mit dem echten Stand von Sonne und Mond, der echten Ortszeit und, wenn du magst, dem echten Wetter. Gebäude, Straßen, Wasser und Namen stammen aus OpenStreetMap, das Relief aus offenen Höhenmodellen. Alles Persönliche bleibt auf deinem Gerät.',
  dataHeading: 'Daten und Lizenzen',
  guardSafer: 'TERRA wurde beim letzten Mal unerwartet beendet. Du machst dort weiter, wo du warst.',
  guardEased: 'Damit es flüssig bleibt, zeichne ich etwas sparsamer.', guardHint: 'Auf „Höchste“ kommt dieses Gerät hier kaum hinterher. „Hoch“ läuft flüssiger.',
  immersive: 'Unterwegs nur die Welt zeigen',
  hintClimb: 'Halt die Leiste oben: Von hier geht es ohne Halt bis ins All.',
  wxReal: 'Echtes Wetter', wxTry: 'Wetter ausprobieren', staged: 'gespielt', wxTryInfo: 'Ein gewähltes Wetter ist gespielt, nicht gemessen. Es gilt, bis du zum echten Wetter zurückkehrst oder TERRA neu startest.',
  guardKicker: 'Einen Moment', guardReload: 'Das System hat TERRA den Grafikspeicher entzogen. Ich lade neu und bringe dich zurück.',
  libraryHeading: 'Fotos, Modelle und Aufnahmen', libraryInfo: '{n} Einträge in der Bibliothek, alle frei lizenziert.', libraryItems: '{n} Einträge', libraryItem: '1 Eintrag', publicDomain: 'gemeinfrei',
  offlineSave: 'Für offline speichern', offlineInfo: 'Holt alle Fotos, Modelle und Aufnahmen auf dieses Gerät (rund {mb} MB, am besten im WLAN).',
  offlineStart: 'Wird geholt …', offlineProgress: '{done} von {total} Dateien gespeichert …', offlineDone: 'Alle {total} Dateien sind gespeichert.',
  offlineFailed: '{n} von {total} Dateien waren nicht erreichbar. Versuch es später noch einmal.', offlineNoWorker: 'Das geht erst, wenn TERRA einmal vollständig über das Netz geladen wurde.',
  estimateNote: 'Wo OpenStreetMap keine Gebäudehöhe kennt, schätzt TERRA sie aus der Grundfläche. Lockere Bäume in Wohngebieten, Laternen und der Verkehr sind ergänzt. Sterne: HYG-Datenbank (CC BY-SA 4.0). Planetenbahnen nach JPL. Fassaden, Dächer und Böden tragen Fotos echter Materialien, nicht Fotos der Häuser selbst. Die Milchstraße von außen und das kosmische Netz sind nach ihrem bekannten Aufbau erzeugt.',
  install: 'Zum Home-Bildschirm hinzufügen, um TERRA wie eine App zu starten.',
  updateReady: 'Eine neue Fassung ist da.', updateNow: 'Neu starten', updateLook: 'Nach neuer Fassung sehen', updateAsking: 'Ich sehe nach …', updateNone: 'Das ist die neueste Fassung.', updateOffline: 'Ich komme gerade nicht ins Netz. Versuch es später noch einmal.',
  updateLoading: 'Eine neue Fassung wird geladen: {n} %. Lass TERRA so lange offen.',
  peersHere: '{n} weitere hier',
  metersUnit: 'm', kmUnit: 'km',
  near: 'bei',
  unknownPlace: 'Unbenannter Ort',
  reanchor: 'Neue Gegend …',
};

const en = {
  tagline: 'The Earth, now.',
  searchPlaceholder: 'Where to?',
  searchGo: 'Search',
  moodsLabel: 'Follow the sun',
  sunrise: 'Sunrise', golden: 'Golden hour', blue: 'Blue hour', night: 'Night', random: 'Anywhere', here: 'My location',
  recent: 'Your places',
  recentEmpty: 'Places you have been will gather here.',
  land: 'Land here',
  bundled: 'works without network',
  noResults: 'No place found. Try another name, or coordinates like 47.37, 8.54.',
  searching: 'Searching …',
  offlinePreview: 'This preview runs without network access: Zurich is included, with simplified terrain. The whole Earth loads in the installed app.',
  offline: 'No connection to the map data. Included and already visited places still work.',
  previewOnly: 'This preview only includes Zurich. Every other place loads in the installed app.',
  packsHeading: 'Included places',
  noData: 'No map data reachable for this place. The world fills in once you are back online.',
  arriving: 'Approaching',
  localTime: 'local time', solarTime: 'local time, estimated',
  jump: 'Jump', openWing: 'Open sail', landNow: 'Land', keepFlying: 'Keep flying',
  orbit: 'Orbit', clouds: 'Clouds', roofs: 'Rooftops', groundLevel: 'Ground',
  toCosmos: 'Into the cosmos', backToEarth: 'Back to Earth', scaleLadder: 'Scale', timeLapse: 'Time lapse',
  rungEarth: 'Earth', rungMoon: 'Earth and Moon', rungInner: 'Inner solar system', rungOuter: 'Solar system', rungStars: 'Neighbouring stars',
  rungGalaxy: 'Milky Way', rungGroup: 'Local Group', rungClusters: 'Galaxy clusters', rungUniverse: 'Observable universe',
  speedNow: 'Now', speedHour: '1 h/s', speedDay: '1 day/s', speedMonth: '1 month/s', speedYear: '1 year/s',
  fromEarth: 'from Earth', lightTakes: 'Light takes', unitMioKm: 'million km', unitAU: 'AU', unitLY: 'light-years', unitKLY: 'thousand light-years',
  unitMLY: 'million light-years', unitGLY: 'billion light-years', unitDays: 'days', unitYears: 'years', unitKYears: 'thousand years', unitMYears: 'million years', unitGYears: 'billion years',
  cosmosHint: 'Pinch to fly further out.',
  edgeDistance: 'Edge of the observable: 46.5 billion light-years', oldestLight: 'Oldest light: 13.8 billion years on its way', todayDistance: 'Distance today – space itself is expanding',
  toOrbit: 'To orbit', menu: 'Menu', lantern: 'Leave a light', postcard: 'Postcard',
  hintGlobe: 'Spin the globe and tap a place.',
  hintMove: 'Drag left to walk. Drag right to look around.',
  hintMoveDesktop: 'W A S D to walk. Drag to look. Space to jump. E and Q to rise and sink.',
  hintRail: 'Slide the altitude rail on the right upward to rise and glide.',
  hintOrbit: 'The top of the rail leads back to orbit.',
  lanternTitle: 'A light for this place',
  lanternPlaceholder: 'A thought, a greeting, a date …',
  lanternPlace: 'Leave light',
  lanternPlaced: 'Your light stays here.',
  cancel: 'Cancel', close: 'Close', remove: 'Remove', save: 'Save', share: 'Share',
  postcardTitle: 'Postcard',
  postcardSaved: 'Postcard saved.',
  postcardHold: 'Press and hold the picture to save it.',
  tabJournal: 'Journal', tabLight: 'Light & time', tabWanderer: 'Wanderer', tabSettings: 'Settings', tabAbout: 'About TERRA',
  statsWalk: 'on foot', statsGlide: 'on the wind', statsPlaces: 'places', statsLights: 'lights',
  journalEmpty: 'No journeys yet. Spin the globe and tap a place.',
  lightsHeading: 'Your lights',
  travel: 'Travel there',
  timeNow: 'Now', timeLive: 'Real time', timeBack: 'Back to now',
  timeLabel: 'Shift time of day',
  liveWeather: 'Real weather at the place',
  sunLine: 'Sun {alt}° {updown} the horizon, bearing {dir}',
  above: 'above', below: 'below',
  moonLine: 'Moon {pct} % illuminated',
  weatherUnknown: 'Weather unknown',
  wx_clear: 'clear', wx_partly: 'partly cloudy', wx_overcast: 'overcast', wx_fog: 'fog', wx_sea: 'sea of fog', wx_drizzle: 'drizzle', wx_rain: 'rain', wx_snow: 'snow', wx_storm: 'thunderstorm',
  yourName: 'Your name', namePlaceholder: 'How others see you',
  cloakColor: 'Cloak colour',
  quality: 'Picture quality', q_auto: 'Automatic', q_low: 'Light', q_medium: 'Balanced', q_high: 'High', q_max: 'Highest',
  neuHoechste: 'New: picture quality “Highest”. As sharp and rich as possible, at 30 instead of 60 frames per second if needed.', neuHoechsteAn: 'Turn on',
  q_maxInfo: 'Highest: as sharp and rich as possible, at 30 instead of 60 frames per second if need be.', q_vorsicht: 'TERRA ended unexpectedly today, so it saves memory where you cannot see it. Your level stays.',
  reportCopy: 'Copy device report', reportCopied: 'Copied. You can paste it now.', reportInfo: 'Speed, memory and interruptions on this device. No name, no location. It only goes where you paste it.',
  sound: 'Sound', language: 'Language', voiceLevel: 'Voice volume', voiceLevelInfo: 'People, creatures and GENESIS. Let go to hear a sample.',
  voiceKind: 'Kind of voice', vk_auto: 'New', vk_natur: 'Extra natural', vk_frueher: 'As before',
  voiceKindInfo: 'New: quick, with moods, for every device (German). As before: the voices up to version 0.22. They come in a separate file; without it, the new one speaks.', voiceKindInfoPC: 'New: quick, with moods (German). Extra natural: needs a strong computer and starts a little later. As before: the voices up to version 0.22. Both come in a separate file; without it, the new one speaks.',
  storage: 'Offline storage', storageInfo: 'Visited places stay stored on this device.',
  clearTiles: 'Delete tiles', clearTraces: 'Delete light trails', cleared: 'Deleted.',
  tilesStat: '{n} tiles loaded ({pack} included, {cache} from storage, {net} from the network)',
  aboutText: 'TERRA shows every place as it is right now: the real position of sun and moon, the real local time and, if you like, the real weather. Buildings, streets, water and names come from OpenStreetMap, the terrain from open elevation models. Everything personal stays on your device.',
  dataHeading: 'Data and licences',
  guardSafer: 'TERRA ended unexpectedly last time. You carry on where you were.',
  guardEased: 'To keep things smooth, I am drawing a little lighter.', guardHint: 'At “Highest” this device can barely keep up here. “High” runs smoother.',
  immersive: 'Show only the world while moving',
  hintClimb: 'Keep the rail up: from here it goes all the way to space.',
  wxReal: 'Real weather', wxTry: 'Try a weather', staged: 'staged', wxTryInfo: 'A chosen weather is staged, not measured. It stays until you return to the real weather or restart TERRA.',
  guardKicker: 'One moment', guardReload: 'The system took the graphics memory away from TERRA. I am reloading and will bring you back.',
  libraryHeading: 'Photos, models and imagery', libraryInfo: '{n} items in the library, all openly licensed.', libraryItems: '{n} items', libraryItem: '1 item', publicDomain: 'public domain',
  offlineSave: 'Save for offline use', offlineInfo: 'Fetches all photos, models and imagery onto this device (about {mb} MB, best over Wi-Fi).',
  offlineStart: 'Fetching …', offlineProgress: '{done} of {total} files saved …', offlineDone: 'All {total} files are saved.',
  offlineFailed: '{n} of {total} files could not be reached. Try again later.', offlineNoWorker: 'This works once TERRA has been loaded completely over the network.',
  estimateNote: 'Where OpenStreetMap has no building height, TERRA estimates it from the footprint. Scattered trees in residential areas, street lamps and traffic are added. Stars: HYG database (CC BY-SA 4.0). Planet orbits after JPL. Facades, roofs and ground carry photos of real materials, not photos of the buildings themselves. The Milky Way from outside and the cosmic web are generated from their known structure.',
  install: 'Add to your home screen to launch TERRA like an app.',
  updateReady: 'A new version is ready.', updateNow: 'Restart', updateLook: 'Check for a new version', updateAsking: 'Checking …', updateNone: 'This is the latest version.', updateOffline: 'No connection right now. Try again later.',
  updateLoading: 'A new version is loading: {n} %. Keep TERRA open until it is done.',
  peersHere: '{n} others here',
  metersUnit: 'm', kmUnit: 'km',
  near: 'near',
  unknownPlace: 'Unnamed place',
  reanchor: 'New region …',
};

const DICTS = { de, en };

/** Erweiterungen und Module bringen ihre eigenen Texte mit: extendStrings({ de: { … }, en: { … } }). */
export function extendStrings(extra) {
  for (const [code, dict] of Object.entries(extra)) if (DICTS[code]) Object.assign(DICTS[code], dict);
}
let lang = 'de';

export function setLanguage(l) {
  lang = DICTS[l] ? l : 'de';
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
  for (const el of document.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
}

export const getLanguage = () => lang;
export const detectLanguage = () => ((navigator.language || 'de').toLowerCase().startsWith('de') ? 'de' : 'en');

export function t(key, vars) {
  let s = DICTS[lang][key] ?? de[key] ?? key;
  if (vars) for (const k of Object.keys(vars)) s = s.replace(`{${k}}`, vars[k]);
  return s;
}

/** 1234 m → "1,2 km"; 80 m → "80 m" */
export function formatDistance(m) {
  if (m < 950) return `${Math.round(m / 10) * 10} ${t('metersUnit')}`;
  const km = m / 1000;
  return `${km >= 100 ? Math.round(km) : km.toFixed(1).replace('.', lang === 'de' ? ',' : '.')} ${t('kmUnit')}`;
}

export function formatCoords(lat, lon) {
  const f = (v, pos, neg) => {
    const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60);
    return `${d}°${String(m).padStart(2, '0')}′ ${v >= 0 ? pos : neg}`;
  };
  return `${f(lat, 'N', 'S')}  ${f(lon, lang === 'de' ? 'O' : 'E', 'W')}`;
}

export function compassWord(bearing) {
  const names = lang === 'de' ? ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'] : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(bearing / 45) % 8];
}
