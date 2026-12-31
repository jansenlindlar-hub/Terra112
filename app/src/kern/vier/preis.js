import { teile } from './strom.js';

/** Was ein Ausdruck kostet, solange niemand Erfahrung mit ihm hat: jeder Baustein zwei Bit */
export const baupreis = (x) => 1 + teile(x).reduce((s, y) => s + (['T', 'Z', 'Tat', 'Zeichen', 'immer'].includes(y[0]) ? 0.3 : 2), 0);
