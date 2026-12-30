import { useEffect, useRef } from 'react';
import { ScoreBuilder, spell, type Column } from '../score/engrave';
import type { Snapshot } from '../types';
import { useCanvas } from './useCanvas';

const INK = '#1c1826';

/** A grand staff on paper, engraved a moment behind the playing. */
export function Staff({ snapshot, running }: { snapshot: Snapshot; running: boolean }) {
  const score = useRef(new ScoreBuilder());
  const scroll = useRef(0);
  const lastTime = useRef(0);

  useEffect(() => {
    if (snapshot.time < lastTime.current) { score.current.reset(); scroll.current = 0; } // a new session
    lastTime.current = snapshot.time;
    score.current.update(snapshot, !running);
  }, [snapshot, running]);

  const ref = useCanvas((c, w, h) => {
    const s = h / 23; // distance between staff lines
    const trebleBottom = s * 9, bassTop = s * 13;
    const { columns, fifths } = score.current;
    const line = (x1: number, y1: number, x2: number, y2: number, width = 1) => {
      c.lineWidth = width;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    };
    const text = (t: string, x: number, y: number, size: number, bold = false) => {
      c.font = `${bold ? 'bold ' : ''}${size}px serif`;
      c.fillText(t, x, y);
    };
    c.fillStyle = INK;
    c.strokeStyle = '#8d8798';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < 5; i++) {
      line(8, trebleBottom - i * s, w - 8, trebleBottom - i * s);
      line(8, bassTop + i * s, w - 8, bassTop + i * s);
    }
    c.strokeStyle = INK;
    line(8, trebleBottom - 4 * s, 8, bassTop + 4 * s, 1.5);
    text('𝄞', 8 + s * 2, trebleBottom - s * 1.7, s * 5.4);
    text('𝄢', 8 + s * 2, bassTop + s * 1.6, s * 3.8);

    // Key signature
    const count = Math.abs(fifths);
    const trebleSteps = fifths > 0 ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31];
    for (let i = 0; i < count; i++) {
      const x = s * 4.6 + i * s * 0.95;
      const t = trebleSteps[i];
      text(fifths > 0 ? '♯' : '♭', x, trebleBottom - ((t - 30) * s) / 2, s * 2.1);
      text(fifths > 0 ? '♯' : '♭', x, bassTop + ((26 - (t - 14)) * s) / 2, s * 2.1);
    }

    const left = s * 5.5 + count * s * 0.95;
    const layout = columns.map((col) => {
      const signs = col.notes.filter((n) => spell(n.midi, fifths).sign).length;
      const room = s * (3 + 1.3 * Math.log2(1 + col.beats * 2)) + Math.min(2, signs) * s * 1.1;
      return { col, room: Math.max(room, col.chord.length * s * 1.0 + s), lead: Math.min(2, signs) * s * 1.1 + s * 1.2 };
    });
    const total = layout.reduce((a, l) => a + l.room, 0);
    const overflow = Math.max(0, total - (w - left - 16));
    scroll.current += (overflow - scroll.current) * 0.12;

    c.save();
    c.beginPath(); c.rect(left, 0, w - left - 4, h); c.clip();
    let x = left - scroll.current;
    for (const l of layout) {
      if (x + l.room > left) drawColumn(l.col, x + l.lead);
      x += l.room;
    }
    c.restore();

    function drawColumn(col: Column, x: number) {
      c.fillStyle = c.strokeStyle = INK;
      if (col.chord) text(col.chord, x, s * 1.3, s * 1.8, true);
      for (const treble of [true, false]) {
        const hand = col.notes.filter((n) => n.midi >= 60 === treble);
        if (!hand.length) continue;
        const [bottom, top] = treble ? [30, 38] : [18, 26];
        const yOf = (step: number) => (treble ? trebleBottom - ((step - 30) * s) / 2 : bassTop + ((26 - step) * s) / 2);
        let octave = 0;
        const notes = hand.map((n) => {
          let { step, sign } = spell(n.midi, fifths);
          // Very high or low notes are written an octave nearer and marked.
          while (step > top + 6) { step -= 7; octave = 1; }
          while (step < bottom - 6) { step += 7; octave = -1; }
          return { step, sign };
        }).sort((a, b) => a.step - b.step);
        const lo = notes[0].step, hi = notes[notes.length - 1].step;
        const up = (lo + hi) / 2 < bottom + 4;
        const open = col.beats >= 2;

        let shifted = false, signColumn = 0, lastSign = 99;
        notes.forEach((n, i) => {
          // Neighbouring steps sit on opposite sides of the stem.
          shifted = i > 0 && n.step - notes[i - 1].step <= 1 && !shifted;
          const nx = x + (shifted ? s * 1.25 : 0), y = yOf(n.step);
          for (let t = bottom - 2; t >= n.step; t -= 2) line(nx - s, yOf(t), nx + s, yOf(t));
          for (let t = top + 2; t <= n.step; t += 2) line(nx - s, yOf(t), nx + s, yOf(t));
          c.beginPath();
          c.ellipse(nx, y, s * 0.66, s * 0.47, -0.35, 0, Math.PI * 2);
          if (open) { c.lineWidth = s * 0.22; c.stroke(); } else c.fill();
          if (n.sign) {
            signColumn = n.step - lastSign < 6 ? (signColumn + 1) % 3 : 0;
            lastSign = n.step;
            text(n.sign, x - s * 1.35 - signColumn * s * 0.85, y, s * 2);
          }
          if ([1.5, 3].includes(col.beats)) {
            c.beginPath();
            c.arc(x + s * (notes.length > 1 ? 2.3 : 1.2), y - (n.step % 2 === 0 ? s / 2 : 0), s * 0.18, 0, Math.PI * 2);
            c.fill();
          }
        });

        const tip = up ? yOf(hi) - s * 3.2 : yOf(lo) + s * 3.2;
        const stemX = x + (up ? s * 0.62 : -s * 0.62);
        if (col.beats < 4) line(stemX, up ? yOf(lo) : yOf(hi), stemX, tip, 1.5);
        const flags = col.beats < 0.5 ? 2 : col.beats < 1 ? 1 : 0;
        const dir = up ? 1 : -1;
        for (let f = 0; f < flags; f++) {
          const fy = tip + dir * f * s * 0.8;
          c.beginPath();
          c.moveTo(stemX, fy);
          c.quadraticCurveTo(stemX + s * 1.3, fy + dir * s * 0.9, stemX + s * 0.8, fy + dir * s * 2);
          c.lineWidth = s * 0.2;
          c.stroke();
        }
        if (octave) text(octave > 0 ? '8va' : '8vb', x, octave > 0 ? s * 3 : h - s, s * 1.2);
      }
    }
  });
  return <canvas ref={ref} className="staff" role="img" aria-label="Sheet music with chord names" />;
}
