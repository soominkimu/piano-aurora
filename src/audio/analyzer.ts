import { findChord, type Chord } from './chords';
import { cleanNotes } from './cleanup';
import { detect, spectrum, FFT_SIZE } from './pitch';
import { emptySnapshot, type Mood, type NoteEvent, type Snapshot } from '../types';

export const HOP_SECONDS = 2048 / 48000;

const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

// [mode, speed, loudness, detached, register]. Tune these to your own playing.
const TARGETS: [Mood, number[]][] = [
  ['playful',    [0.7, 0.8, 0.55, 0.7, 0.75]],
  ['joyful',     [0.8, 0.6, 0.75, 0.25, 0.6]],
  ['tender',     [0.6, 0.25, 0.3, 0.1, 0.55]],
  ['sad',        [-0.8, 0.15, 0.25, 0.1, 0.3]],
  ['melancholy', [-0.6, 0.35, 0.5, 0.1, 0.55]],
  ['dramatic',   [-0.6, 0.8, 0.85, 0.3, 0.35]],
];
const WEIGHTS = [0.7, 1.5, 1.2, 1.0, 0.6];
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
// Spread the usual range of note loudness (about -44 to -12 dB) over 0..1.
const loudnessOf = (amp: number) => clamp((20 * Math.log10(amp + 1e-9) + 44) / 32, 0.05, 1);

/** Turns successive audio windows into notes, key, tempo and mood. */
export class Analyzer {
  private time = 0;
  private nextId = 0;
  private notes: NoteEvent[] = [];
  private active = new Map<number, number>(); // midi -> note id
  private hits = new Map<number, number>();
  private misses = new Map<number, number>();
  private floorAmp = new Map<number, number>();
  private chroma = new Array<number>(12).fill(0);
  private scores = new Map<Mood, number>();
  private loudness = 0;
  private recentRms: number[] = [];
  private attackAt = -1;
  private snap: Snapshot = emptySnapshot();

  private chord: Chord | null = null;
  private progression: Chord[] = [];
  private candidate = '';
  private candidateCount = 0;

  constructor(private sampleRate: number) {}

  /** `window` holds the latest samples; `time` is the audio clock in seconds. */
  process(window: Float32Array, time: number): Snapshot {
    this.time = time;
    const recent = window.subarray(window.length - 2048);
    const rms = Math.sqrt(recent.reduce((s, v) => s + v * v, 0) / recent.length);
    const level = clamp((20 * Math.log10(rms + 1e-9) + 55) / 45);
    // A key strike shows up as a sudden rise in the newest samples.
    const fresh = Math.sqrt(recent.reduce((s, v) => s + v * v, 0) / recent.length);
    if (this.recentRms.length && fresh > Math.min(...this.recentRms) * 1.3 + 0.002) this.attackAt = time;
    this.recentRms = [...this.recentRms, fresh].slice(-3);
    const mag = spectrum(window);
    this.track(level > 0.05 ? detect(mag, this.sampleRate) : []);

    for (const midi of this.active.keys()) this.chroma[midi % 12] += 1;
    this.chroma = this.chroma.map((v) => v * 0.996);
    if (level > 0.05) this.loudness = this.loudness * 0.95 + level * 0.05;
    this.notes = this.notes.filter((n) => n.end === null || time - n.end < 12);

    const key = this.estimateKey();
    const bpm = this.estimateTempo();
    const { mood, confidence } = this.estimateMood(key.mode);
    this.updateChord();
    this.snap = {
      time, stamp: performance.now(), level, bands: this.bands(mag),
      notes: this.notes.map((n) => ({ ...n })),
      mood, confidence, chord: this.chord, progression: [...this.progression], keyName: key.name, usesFlats: key.flats, bpm,
    };
    return this.snap;
  }

  private track(found: { midi: number; amp: number }[]) {
    const present = new Set(found.map((f) => f.midi));
    for (const { midi, amp } of found) {
      this.hits.set(midi, (this.hits.get(midi) ?? 0) + 1);
      this.misses.set(midi, 0);
      // The window is still filling just after a strike, so keep the peak of the first moments.
      const sounding = this.notes.find((n) => n.id === this.active.get(midi));
      if (sounding && this.time - sounding.start < 0.2) sounding.velocity = Math.max(sounding.velocity, loudnessOf(amp));
      if (this.active.has(midi)) {
        const low = this.floorAmp.get(midi) ?? amp;
        const note = this.notes.find((n) => n.id === this.active.get(midi));
        // A sharp rise on a held note means the key was struck again.
        if (amp > low * 1.7 && note && this.time - note.start > 0.2 && this.time - this.attackAt < 0.15) {
          this.finish(midi);
          this.begin(midi, amp);
        } else this.floorAmp.set(midi, Math.min(low, amp));
      } else if (this.hits.get(midi)! >= 2) this.begin(midi, amp);
    }
    for (const midi of [...this.hits.keys()]) {
      if (present.has(midi)) continue;
      this.hits.set(midi, 0);
      this.misses.set(midi, (this.misses.get(midi) ?? 0) + 1);
      if (this.misses.get(midi)! >= 3) {
        // The key was released when the first miss happened, two hops ago.
        this.finish(midi, this.time - 2 * HOP_SECONDS);
        this.hits.delete(midi);
      }
    }
  }

  private begin(midi: number, amp: number) {
    this.active.set(midi, ++this.nextId);
    this.floorAmp.set(midi, amp);
    this.notes.push({ id: this.nextId, midi, start: this.time, end: null, strength: Math.min(1, Math.sqrt(amp) * 2.5), velocity: loudnessOf(amp) });
  }

  private finish(midi: number, at = this.time) {
    const note = this.notes.find((n) => n.id === this.active.get(midi));
    if (note) note.end = Math.max(note.start, at);
    this.active.delete(midi);
  }

  /** A new chord must hold for a few frames before it is announced. */
  private updateChord() {
    const found = findChord(cleanNotes(this.notes, this.time), this.time - 0.65, this.time);
    const id = found ? `${found.root}${found.quality}` : '';
    this.candidateCount = id === this.candidate ? this.candidateCount + 1 : 1;
    this.candidate = id;
    if (this.candidateCount < 7) return;
    this.chord = found;
    const last = this.progression[this.progression.length - 1];
    if (found && (!last || last.root !== found.root || last.quality !== found.quality)) {
      this.progression = [...this.progression, found].slice(-6);
    }
  }

  /** Onset times, with chord notes merged into one. */
  private onsets(since: number): number[] {
    const out: number[] = [];
    for (const n of this.notes) {
      if (n.start >= since && (!out.length || n.start - out[out.length - 1] > 0.07)) out.push(n.start);
    }
    return out;
  }

  private estimateTempo(): number {
    const t = this.onsets(this.time - 10);
    const gaps = t.slice(1).map((v, i) => v - t[i]).filter((g) => g > 0.1 && g < 2).sort((a, b) => a - b);
    if (gaps.length < 4) return this.snap.bpm;
    let bpm = 60 / gaps[gaps.length >> 1];
    while (bpm > 160) bpm /= 2;
    while (bpm < 60) bpm *= 2;
    return this.snap.bpm * 0.9 + bpm * 0.1;
  }

  /** Krumhansl-Schmuckler key finding. mode is +1 for clearly major, -1 for clearly minor. */
  private estimateKey() {
    const total = this.chroma.reduce((a, b) => a + b, 0);
    if (total <= 8) return { name: '—', mode: 0, flats: false };
    const correlate = (profile: number[], tonic: number) => {
      const mx = total / 12, my = profile.reduce((a, b) => a + b, 0) / 12;
      let xy = 0, xx = 0, yy = 0;
      for (let i = 0; i < 12; i++) {
        const x = this.chroma[(i + tonic) % 12] - mx, y = profile[i] - my;
        xy += x * y; xx += x * x; yy += y * y;
      }
      return xy / Math.sqrt(xx * yy + 1e-12);
    };
    const maj = NAMES.map((_, i) => correlate(MAJOR, i));
    const min = NAMES.map((_, i) => correlate(MINOR, i));
    const bestMaj = Math.max(...maj), bestMin = Math.max(...min);
    const isMajor = bestMaj >= bestMin;
    const tonic = isMajor ? maj.indexOf(bestMaj) : min.indexOf(bestMin);
    return {
      name: `${NAMES[tonic]} ${isMajor ? 'major' : 'minor'}`,
      mode: clamp((bestMaj - bestMin) * 6, -1, 1),
      flats: (isMajor ? [1, 3, 5, 8, 10] : [0, 2, 3, 5, 7, 10]).includes(tonic),
    };
  }

  /** A rule-of-thumb estimate from the last 8 seconds. */
  private estimateMood(mode: number): { mood: Mood; confidence: number } {
    const window = this.notes.filter((n) => this.time - n.start < 8);
    const starts = this.onsets(this.time - 8);
    if (window.length < 8 || starts.length < 3 || this.time - starts[0] < 3) {
      this.scores.clear();
      return { mood: 'listening', confidence: 0 };
    }
    const span = Math.max(2, this.time - starts[0]);
    const speed = Math.min(1, starts.length / span / 5);
    const register = clamp((window.reduce((s, n) => s + n.midi, 0) / window.length - 48) / 36);
    // Share of each inter-onset gap left silent: high means staccato.
    const held: number[] = [];
    for (let i = 0; i + 1 < starts.length; i++) {
      const n = window.find((w) => Math.abs(w.start - starts[i]) < 0.07);
      if (n) held.push(Math.min(1, ((n.end ?? this.time) - n.start) / (starts[i + 1] - starts[i])));
    }
    const detached = held.length ? 1 - held.reduce((a, b) => a + b, 0) / held.length : 0.2;
    const x = [mode, speed, this.loudness, detached, register];

    const raw = TARGETS.map(([mood, target]) =>
      [mood, Math.exp(-5 * target.reduce((d, t, i) => d + WEIGHTS[i] * (x[i] - t) ** 2, 0))] as const);
    const total = raw.reduce((s, [, v]) => s + v, 0) + 1e-12;
    for (const [mood, v] of raw) this.scores.set(mood, (this.scores.get(mood) ?? 0) * 0.95 + (v / total) * 0.05);
    const sum = [...this.scores.values()].reduce((a, b) => a + b, 0);
    const [mood, value] = [...this.scores].reduce((a, b) => (b[1] > a[1] ? b : a));
    return { mood, confidence: value / (sum + 1e-12) };
  }

  private bands(mag: Float64Array): number[] {
    const binHz = this.sampleRate / FFT_SIZE;
    return Array.from({ length: 24 }, (_, i) => {
      const lo = Math.floor((50 * 100 ** (i / 24)) / binHz);
      const hi = Math.max(lo + 1, Math.floor((50 * 100 ** ((i + 1) / 24)) / binHz));
      let peak = 0;
      for (let k = lo; k < Math.min(hi, mag.length); k++) peak = Math.max(peak, mag[k]);
      return Math.max(clamp((20 * Math.log10(peak + 1e-9) + 65) / 55), this.snap.bands[i] * 0.82);
    });
  }
}
