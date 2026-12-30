import type { NoteEvent } from '../types';

const OVERTONES = [12, 19, 24, 28, 31];

/** Removes what is most likely not a key press: blips, overtones and semitone smears. */
export function cleanNotes(notes: NoteEvent[], now: number, minLength = 0.1): NoteEvent[] {
  const long = notes.filter((n) => (n.end ?? now) - n.start >= minLength);
  return long.filter((n) => !long.some((o) => {
    if (o === n) return false;
    const together = o.start <= n.start + 0.1 && (o.end === null || o.end > n.start);
    if (!together) return false;
    if (OVERTONES.includes(n.midi - o.midi) && n.strength < o.strength * 0.6) return true;
    return Math.abs(n.midi - o.midi) === 1 && Math.abs(n.start - o.start) < 0.1 && n.strength < o.strength * 0.7;
  }));
}
