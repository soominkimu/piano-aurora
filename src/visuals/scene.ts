import { moodStyle, type NoteEvent, type Snapshot } from '../types';

/** Everything a visual style needs to draw one frame. */
export interface Scene {
  w: number; h: number;
  boost: number; // larger effects on narrow screens
  phase: number; // animation time, scaled by the mood's speed
  now: number; // audio clock, seconds
  snap: Snapshot;
  mood: (typeof moodStyle)[keyof typeof moodStyle];
}

export type Painter = (c: CanvasRenderingContext2D, scene: Scene) => void;

export const hsla = (hue: number, light: number, alpha: number) => `hsla(${hue}, 90%, ${light}%, ${alpha})`;
/** Colour follows the circle of fifths, so related notes look related. */
export const noteHue = (midi: number) => ((midi * 7) % 12) * 30;
/** 0 for the lowest usual notes, 1 for the highest. */
export const pitchPosition = (midi: number) => Math.max(0, Math.min(1, (midi - 36) / 60));
/** A repeatable pseudo-random number from 0 to 1. */
export const random = (seed: number) => {
  const v = Math.sin(seed * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

export const recentNotes = (s: Scene, seconds: number): { note: NoteEvent; age: number }[] =>
  s.snap.notes.map((note) => ({ note, age: s.now - note.start })).filter((n) => n.age >= 0 && n.age < seconds);

export function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  c.fill();
}

export function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, hue: number, alpha: number) {
  if (r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hsla(hue, 70, alpha));
  g.addColorStop(1, hsla(hue, 60, 0));
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
