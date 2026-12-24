// Texte von GENESIS. Was geschätzt oder nur gerechnet ist, wird auch so genannt.
import { extendStrings } from '../../ui/i18n.js';

extendStrings({
  de: {
    evoTitle: 'GENESIS', evoIntro: 'Auftrag: immer fähiger werden. Im Wechsel arbeitet GENESIS eine Runde an sich selbst und eine an seiner Welt und der App. Alles bleibt auf diesem Gerät, ohne Netz und ohne Konto.',
    evoRest: 'Gerade rechnet nichts.', evoRoundSelf: 'Runde {n}: an sich selbst', evoRoundWork: 'Runde {n}: an der Welt und der App', evoSounds: 'Klänge',
    evoSelfHead: 'Wie fähig es ist', evoAbleChart: 'Können in % der Urfassung', evoAble: 'Findet bei gleichem Aufwand {v} % dessen, was seine Urfassung fand (Bereich {a} bis {b}, geprüft auf {n} frischen Aufgaben).', evoStill: 'Seit {n} Runden kam keine bessere Fassung.',
    evoOn: 'Evolution', evoWrite: 'Darf sich weiterschreiben', evoAsleep: 'GENESIS schläft: Der Selbsttest beim Start hat nicht bestanden ({why}). TERRA läuft mit den mitgelieferten Fassungen.',
    evoEpoch: 'Epoche', evoSpecies: 'Arten', evoBlocks: 'Bausteine', evoDepth: 'Stufen',
    evoGrowBlocks: 'Bausteine der Bibliothek', evoGrowLength: 'Rechenschritte je Art', evoAtEpoch: 'Epoche {e}: {v}', evoTable: 'Als Tabelle',
    evoLearned: 'Was es über dein Gerät weiß', evoNothing: 'Noch nichts. Nach ein paar Minuten in der Welt stehen hier die ersten Beobachtungen.',
    evoScene: '{scene}: {fps} Bilder je Sekunde bei {q} % der möglichen Bildqualität, {t} % der ruhigen Bilder im Takt.', evoWarm: 'Dein Gerät hat zuletzt viel gerechnet; GENESIS geht darum vorsichtiger vor.',
    evoCaps: 'Nach einem Absturz begrenzt: {n}. Die Grenze läuft von selbst ab.', sc_city: 'In der Stadt', sc_country: 'Auf dem Land', sc_forest: 'Im Wald', sc_water: 'Am Wasser', sc_clouds: 'In den Wolken', sc_space: 'Im All', sc_orbit: 'Im Orbit',
    evoSelf: '{w} von {n} neuen Fassungen waren auf unbekannten Aufgaben besser und wurden behalten.', evoTours: 'Touren „{kind}“: {n} gelernt, {d} in Ruhe beendet.',
    evoDiary: 'Tagebuch', evoCode: 'Selbst geschriebener Code', evoGen: 'Generation {g}', evoSeed: 'noch die Fassung von Hand', evoTrial: 'im Probelauf', evoCost: '{a} statt {b} Rechenschritte (geschätzt)',
    evoDream: 'Nachtmodus', evoDreamInfo: 'Gerät ans Ladegerät legen: Dann rechnet GENESIS mit fast voller Kraft weiter. Wird das Gerät warm, macht es Pause.', evoReset: 'Alles vergessen', evoResetAsk: 'Wirklich alles vergessen?', evoResetDone: 'Zurück bei den mitgelieferten Vorfahren.',
    evoWake: 'Tippen zum Aufwachen', evoTooWarm: 'Pause, das Gerät ist warm', evoPlug: 'Nicht am Strom? Dann besser aufwachen.', evoYield: '{y} Funde je 1000 Versuche', evoTried: '{n} Versuche', evoNoPower: 'Der Nachtmodus braucht Strom vom Ladegerät.',
    org_regler: 'Regelung der Bildqualität', org_lerner: 'Lernregel des Kostenmodells', org_mutator: 'Der Mutator (schreibt neue Programme)', org_strategie: 'Die Strategie (womit als Nächstes gesucht wird)', org_ahnung: 'Die Ahnung (welches Kind eine Messung lohnt)', evoSelfCode: 'Teil des Selbst', org_wolkenform: 'Form der Wolken', org_filmkurve: 'Filmkurve',
  },
  en: {
    evoTitle: 'GENESIS', evoIntro: 'Mission: keep getting more capable. GENESIS alternates: one round on itself, one on its world and the app. Everything stays on this device, with no network and no account.',
    evoRest: 'Nothing is computing right now.', evoRoundSelf: 'Round {n}: working on itself', evoRoundWork: 'Round {n}: working on the world and the app', evoSounds: 'sounds',
    evoSelfHead: 'How capable it is', evoAbleChart: 'Capability in % of the first version', evoAble: 'With the same effort it finds {v} % of what its first version found (range {a} to {b}, tested on {n} fresh tasks).', evoStill: 'No better version for {n} rounds.',
    evoOn: 'Evolution', evoWrite: 'May keep rewriting itself', evoAsleep: 'GENESIS is asleep: the self-test at start failed ({why}). TERRA runs with the versions it shipped with.',
    evoEpoch: 'epoch', evoSpecies: 'species', evoBlocks: 'blocks', evoDepth: 'levels',
    evoGrowBlocks: 'Building blocks in the library', evoGrowLength: 'Computing steps per species', evoAtEpoch: 'Epoch {e}: {v}', evoTable: 'As a table',
    evoLearned: 'What it knows about your device', evoNothing: 'Nothing yet. The first observations appear here after a few minutes in the world.',
    evoScene: '{scene}: {fps} frames per second at {q} % of the possible image quality, {t} % of calm frames on time.', evoWarm: 'Your device has been working hard lately, so GENESIS is being more careful.',
    evoCaps: 'Limited after a crash: {n}. The limit expires by itself.', sc_city: 'In the city', sc_country: 'In the country', sc_forest: 'In the forest', sc_water: 'By the water', sc_clouds: 'In the clouds', sc_space: 'In space', sc_orbit: 'In orbit',
    evoSelf: '{w} of {n} new versions did better on unknown tasks and were kept.', evoTours: 'Tours “{kind}”: learned from {n}, {d} finished in peace.',
    evoDiary: 'Diary', evoCode: 'Self-written code', evoGen: 'Generation {g}', evoSeed: 'still the hand-written version', evoTrial: 'on trial', evoCost: '{a} instead of {b} computing steps (estimated)',
    evoDream: 'Night mode', evoDreamInfo: 'Put the device on its charger: GENESIS then keeps computing at almost full power. It pauses when the device gets warm.', evoReset: 'Forget everything', evoResetAsk: 'Really forget everything?', evoResetDone: 'Back to the ancestors it shipped with.',
    evoWake: 'Tap to wake up', evoTooWarm: 'Pausing, the device is warm', evoPlug: 'Not plugged in? Then better wake up.', evoYield: '{y} finds per 1000 trials', evoTried: '{n} trials', evoNoPower: 'Night mode needs power from the charger.',
    org_regler: 'Image quality control', org_lerner: 'Learning rule of the cost model', org_mutator: 'The mutator (writes new programs)', org_strategie: 'The strategy (how to search next)', org_ahnung: 'The hunch (which child is worth measuring)', evoSelfCode: 'part of itself', org_wolkenform: 'Shape of the clouds', org_filmkurve: 'Film curve',
  },
});
