import type { NoteEvent } from '../types';

export interface Chord { root: number; quality: string; bass: number }

// [suffix for the score, spoken name, intervals, fifth may be left out]
const QUALITIES: [string, string, number[], boolean][] = [
  ['', 'major', [0, 4, 7], false],
  ['m', 'minor', [0, 3, 7], false],
  ['7', 'dominant 7th', [0, 4, 7, 10], true],
  ['m7', 'minor 7th', [0, 3, 7, 10], true],
  ['maj7', 'major 7th', [0, 4, 7, 11], true],
  ['dim', 'diminished', [0, 3, 6], false],
  ['sus4', 'suspended 4th', [0, 5, 7], false],
  ['sus2', 'suspended 2nd', [0, 2, 7], false],
  ['m7♭5', 'half-diminished', [0, 3, 6, 10], false],
  ['dim7', 'diminished 7th', [0, 3, 6, 9], false],
  ['aug', 'augmented', [0, 4, 8], false],
];

/** Names the chord formed by the notes sounding between `from` and `to`, including broken chords. */
export function findChord(notes: NoteEvent[], from: number, to: number): Chord | null {
  const weight = new Array<number>(12).fill(0);
  let bassMidi = 999;
  for (const n of notes) {
    const overlap = Math.min(to, n.end ?? to) - Math.max(from, n.start);
    if (overlap < 0.08) continue;
    weight[n.midi % 12] += overlap * (0.4 + n.strength);
    bassMidi = Math.min(bassMidi, n.midi);
  }
  const total = weight.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const share = weight.map((w) => w / total);
  const bass = bassMidi % 12;

  let best: Chord | null = null, bestScore = 0.5;
  QUALITIES.forEach(([quality, , intervals, noFifthOk], index) => {
    for (let root = 0; root < 12; root++) {
      let inside = 0, missing = 0, fits = true;
      for (const i of intervals) {
        const s = share[(root + i) % 12];
        inside += s;
        if (s >= 0.07) continue;
        if (i === 7 && noFifthOk) missing++; else fits = false;
      }
      if (!fits) continue;
      const score = inside - (1 - inside) - 0.15 * missing + (bass === root ? 0.12 : 0) - 0.008 * index;
      if (score > bestScore) { bestScore = score; best = { root, quality, bass }; }
    }
  });
  return best;
}

const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

export const chordSymbol = (c: Chord, flats: boolean) => {
  const names = flats ? FLATS : SHARPS;
  return names[c.root] + c.quality + (c.bass !== c.root ? `/${names[c.bass]}` : '');
};

export const chordName = (c: Chord, flats: boolean) =>
  `${(flats ? FLATS : SHARPS)[c.root]} ${QUALITIES.find((q) => q[0] === c.quality)![1]}`;
