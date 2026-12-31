// Ein kleiner Vorrat muss vergessen können. In der zweiten verdeckten Prüfung von GENESIS IX war das Erbe eine Last: Alte Bausteine mit hohen Zahlen ließen neuen keinen Platz, und Miniaturen ohne Erbe lernten ein neues Fach besser.
// Vergessen heißt hier nur: weniger Gewicht im kleinen Arbeitsvorrat. Im Archiv bleibt jeder Baustein mit Herkunft und alter Zahl erhalten.
import { Eigenvorrat } from './eigenvorrat.js';
const summe = (d) => Object.values(d).reduce((a, b) => a + b, 0);
/** Alt und neu mit festem Verhältnis: Alles Alte zusammen zählt z-mal so viel, wie es bisher zählte, das Neue voll */
export function verblasse(E, neu, z) { const d = {}, a = Math.max(1, summe(E.d)), n = Math.max(1, summe(neu.d)); for (const w in E.d) d[w] = (z * E.d[w]) / a; for (const w in neu.d) d[w] = (d[w] || 0) + neu.d[w] / n; for (const w in d) d[w] = Math.round(1000 * d[w]) || 0.5; return new Eigenvorrat(d); }
/** Jedes Fachgebiet hat eine Stimme, egal wie viel dort geübt wurde. gebiete: so viele stecken schon im alten Vorrat. So wurde aus der Last ein Erbe (offene Versuche an drei Übungssätzen, tools/kern9/wechsel.mjs) */
export const jeFachEineStimme = (E, neu, gebiete) => verblasse(E, neu, gebiete);
