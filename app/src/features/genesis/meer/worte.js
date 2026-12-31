// Was die Orte im Meer heißen – deutsch und englisch. {0} ist ein Name, den die Welt selbst erfunden hat (evolve/library.js · makeName).

import { getLanguage } from '../../../ui/i18n.js';

const WORTE = {
  riff: ['{0}-Riff', '{0} Reef'], tang: ['Tangwald {0}', '{0} Kelp Forest'], bogen: ['Bogen von {0}', 'Arch of {0}'], grotte: ['Grotte {0}', '{0} Grotto'], wrack: ['Wrack der {0}', 'Wreck of the {0}'], ruine: ['Versunkene Halle {0}', 'Sunken Hall of {0}'], glut: ['Leuchtgrund {0}', '{0} Glowing Deep'], wal: ['Walgrund {0}', '{0} Whale Ground'],
};
/** Name eines Orts am Meeresgrund in beiden Sprachen */
export const namen = (art, wort) => { const [de, en] = WORTE[art] || ['{0}', '{0}']; return { de: de.replace('{0}', wort), en: en.replace('{0}', wort) }; };
export const inSprache = (n) => (getLanguage() === 'de' ? n.de : n.en);
