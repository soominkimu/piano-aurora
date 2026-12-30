import type { Chord } from './audio/chords';

export interface NoteEvent { id: number; midi: number; start: number; end: number | null; strength: number; velocity: number /* loudness, 0 to 1 */ }

export type Mood = 'listening' | 'playful' | 'joyful' | 'tender' | 'sad' | 'melancholy' | 'dramatic';

export interface Snapshot {
  time: number; stamp: number; level: number; bands: number[]; notes: NoteEvent[];
  mood: Mood; confidence: number; chord: Chord | null; progression: Chord[]; keyName: string; usesFlats: boolean; bpm: number;
}

export const emptySnapshot = (): Snapshot => ({
  time: 0, stamp: 0, level: 0, bands: new Array(24).fill(0), notes: [],
  mood: 'listening', confidence: 0, chord: null, progression: [], keyName: '—', usesFlats: false, bpm: 90,
});

export const moodStyle: Record<Mood, { label: string; face: string; hues: number[]; speed: number; gravity: number; bg: string }> = {
  listening:  { label: 'Listening…', face: '🙂', hues: [245, 220, 275], speed: 0.7,  gravity: 0,   bg: '#0b0920' },
  playful:    { label: 'Playful', face: '😜',    hues: [52, 330, 160],  speed: 2.2,  gravity: -35, bg: '#241127' },
  joyful:     { label: 'Joyful', face: '😄',     hues: [28, 50, 5],     speed: 1.7,  gravity: -35, bg: '#261507' },
  tender:     { label: 'Tender', face: '🥰',     hues: [335, 180, 280], speed: 0.8,  gravity: 0,   bg: '#1d1020' },
  sad:        { label: 'Sad', face: '😢',        hues: [215, 235, 200], speed: 0.45, gravity: 45,  bg: '#06101f' },
  melancholy: { label: 'Melancholy', face: '😔', hues: [275, 245, 190], speed: 0.6,  gravity: 45,  bg: '#140b26' },
  dramatic:   { label: 'Dramatic', face: '😫',   hues: [355, 285, 25],  speed: 2.0,  gravity: 0,   bg: '#24070d' },
};
