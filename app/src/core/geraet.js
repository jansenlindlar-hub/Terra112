// Telefone und Tablets geben einer Seite wenig Speicher. Wird er knapp, beendet das System sie ohne Vorwarnung. Wer viel Speicher auf einmal braucht
// (Stimmen, der Lernfaden), fragt hier nach und geht sparsamer vor. Safari nennt weder Gerät noch Speicher; ein iPad gibt sich als Mac aus, hat aber einen Tastbildschirm.

const n = globalThis.navigator || {};
export const KLEIN = /iPhone|iPad|iPod|Android/i.test(n.userAgent || '') || ((n.maxTouchPoints || 0) > 1 && /Mac/.test(n.platform || '')) || (n.deviceMemory || 8) <= 4;
