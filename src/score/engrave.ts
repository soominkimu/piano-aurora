import { chordSymbol, findChord } from '../audio/chords';
import { cleanNotes } from '../audio/cleanup';
import type { Snapshot } from '../types';

/** How far the score runs behind the playing, in seconds. */
export const DELAY = 1.2;

export interface Column {
  start: number;
  beats: number; // written length: 0.25, 0.5, 1, 1.5, 2, 3 or 4
  notes: { id: number; midi: number }[];
  chord: string; // shown only where the harmony changes
}

const VALUES = [0.25, 0.5, 1, 1.5, 2, 3, 4];
const nearest = (b: number) => VALUES.reduce((a, v) => (Math.abs(Math.log(v / b)) < Math.abs(Math.log(a / b)) ? v : a));

/** Collects finished notes into evenly engraved columns. */
export class ScoreBuilder {
  columns: Column[] = [];
  fifths = 0; // key signature: positive = sharps, negative = flats
  private done = 0;
  private lastChord = '';
  private wanted = 0;
  private wantedSince = 0;
  private keySet = false;

  reset() { Object.assign(this, new ScoreBuilder()); }

  /** `flush` engraves everything that is left, for when playback stops. */
  update(snap: Snapshot, flush = false) {
    this.updateKey(snap);
    const notes = cleanNotes(snap.notes, snap.time);
    for (;;) {
      const waiting = notes.filter((n) => n.start > this.done).sort((a, b) => a.start - b.start);
      if (!waiting.length) break;
      const start = waiting[0].start;
      if (!flush && snap.time - start < DELAY) break;
      const beat = 60 / snap.bpm;
      const spread = Math.max(0.1, Math.min(0.17, beat / 4)); // keys of one chord never land exactly together
      const group = waiting.filter((n) => n.start - start <= spread);
      const next = waiting[group.length];
      const held = Math.max(...group.map((n) => (n.end ?? snap.time) - n.start));
      const length = next ? Math.min(next.start - start, Math.max(held, beat / 4) * 2.5) : held;
      this.done = group[group.length - 1].start;

      const found = findChord(notes, start, Math.min(snap.time, start + Math.max(0.6, beat)));
      const symbol = found ? chordSymbol(found, this.fifths < 0) : '';
      const chord = symbol && symbol !== this.lastChord ? symbol : '';
      if (symbol) this.lastChord = symbol;

      // Strongest notes only: at most four per hand.
      const strongest = [...group].sort((a, b) => b.strength - a.strength);
      const pick = [...strongest.filter((n) => n.midi >= 60).slice(0, 4), ...strongest.filter((n) => n.midi < 60).slice(0, 4)];
      const unique = pick.filter((n, i) => pick.findIndex((o) => o.midi === n.midi) === i);
      this.columns.push({ start, beats: nearest(length / beat), notes: unique.map((n) => ({ id: n.id, midi: n.midi })), chord });
      if (this.columns.length > 200) this.columns.shift();
    }
  }

  private updateKey(snap: Snapshot) {
    const [tonic, mode] = snap.keyName.split(' ');
    const majors: Record<string, number> = { C: 0, 'D♭': -5, D: 2, 'E♭': -3, E: 4, F: -1, 'F♯': 6, G: 1, 'A♭': -4, A: 3, 'B♭': -2, B: 5 };
    if (!(tonic in majors)) return;
    const names = Object.keys(majors);
    const target = majors[mode === 'minor' ? names[(names.indexOf(tonic) + 3) % 12] : tonic];
    if (target !== this.wanted) { this.wanted = target; this.wantedSince = snap.time; }
    // Don't flip the signature on every passing chord.
    if (snap.time - this.wantedSince > (this.keySet ? 6 : 1.5)) { this.fifths = target; this.keySet = true; }
  }
}

const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // letters F C G D A E B

/** Staff step (C4 = 28) and the accidental needed under this key signature. */
export function spell(midi: number, fifths: number): { step: number; sign: string } {
  const alter = new Array<number>(7).fill(0);
  for (let i = 0; i < Math.abs(fifths); i++) alter[SHARP_ORDER[fifths > 0 ? i : 6 - i]] = Math.sign(fifths);
  const pc = midi % 12;
  let letter = NATURAL.findIndex((n, i) => (n + alter[i] + 12) % 12 === pc);
  let a = letter >= 0 ? alter[letter] : 0;
  let sign = '';
  if (letter < 0) {
    letter = NATURAL.indexOf(pc);
    if (letter >= 0) sign = '♮';
    else {
      a = fifths < 0 ? -1 : 1;
      letter = NATURAL.indexOf((pc - a + 12) % 12);
      sign = a > 0 ? '♯' : '♭';
    }
  }
  return { step: (Math.floor((midi - a) / 12) - 1) * 7 + letter, sign };
}
