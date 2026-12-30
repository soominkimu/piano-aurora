import { useRef } from 'react';
import { cleanNotes } from '../audio/cleanup';
import type { Snapshot } from '../types';
import { useCanvas } from './useCanvas';

const FIRST = 21, LAST = 108; // A0 to C8
const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);
const WHITE_COUNT = 52;

interface Key { pos: number; speed: number; glow: number; velocity: number; note: number; struck: number }

/** Each key with its horizontal place, measured in white-key widths. */
const KEYS = (() => {
  let white = 0;
  return Array.from({ length: LAST - FIRST + 1 }, (_, i) => {
    const midi = FIRST + i, black = isBlack(midi);
    return { midi, black, x: black ? white - 0.31 : white++, width: black ? 0.62 : 1 };
  });
})();

export function Keyboard({ snapshot, running }: { snapshot: Snapshot; running: boolean }) {
  const keys = useRef<Key[]>(KEYS.map(() => ({ pos: 0, speed: 0, glow: 0, velocity: 0, note: 0, struck: 0 })));
  const last = useRef(0);

  const ref = useCanvas((c, w, h, t) => {
    const dt = Math.min(0.033, last.current ? (t - last.current) / 1000 : 0.016);
    last.current = t;
    const unit = w / WHITE_COUNT;
    const top = h * 0.4, length = h * 0.52, travel = h * 0.07; // space above the keys is for light

    const down = new Map(running
      ? cleanNotes(snapshot.notes, snapshot.time, 0).filter((n) => n.end === null).map((n) => [n.midi, n])
      : []);

    KEYS.forEach((info, i) => {
      const k = keys.current[i], note = down.get(info.midi);
      if (note) {
        if (note.id !== k.note) { // new strike: louder notes hit harder
          k.note = note.id;
          k.struck = t;
          k.speed += 6 + 22 * note.velocity;
        }
        k.velocity = note.velocity;
        k.glow = 1;
      } else k.glow *= Math.exp(-dt / (0.12 + 0.45 * k.velocity));
      // A damped spring gives the dip on press and the small bounce on release.
      const target = note ? 0.55 + 0.45 * k.velocity : 0;
      k.speed += ((target - k.pos) * 900 - k.speed * 34) * dt;
      k.pos = Math.max(-0.25, Math.min(1.4, k.pos + k.speed * dt));
    });

    const hue = (midi: number) => ((midi * 7) % 12) * 30;

    const drawKey = (i: number) => {
      const info = KEYS[i], k = keys.current[i];
      const x = info.x * unit, width = info.width * unit;
      const height = info.black ? length * 0.62 : length;
      const y = top + k.pos * travel;
      c.fillStyle = info.black ? '#14111c' : '#f4f1ea';
      c.beginPath();
      c.roundRect(x + 0.5, y, width - 1, height, [0, 0, 3, 3]);
      c.fill();
      // Front edge: it gets thinner as the key goes down.
      c.fillStyle = info.black ? '#3a3548' : '#bdb7aa';
      c.fillRect(x + 0.5, y + height - 2, width - 1, Math.max(1, travel * (1 - k.pos) + 2));
      if (k.glow > 0.02) {
        const light = 70 - 20 * k.velocity;
        const fill = c.createLinearGradient(0, y, 0, y + height);
        fill.addColorStop(0, `hsla(${hue(info.midi)}, 95%, ${light}%, ${0.15 * k.glow})`);
        fill.addColorStop(1, `hsla(${hue(info.midi)}, 95%, ${light}%, ${(0.45 + 0.55 * k.velocity) * k.glow})`);
        c.fillStyle = fill;
        c.fillRect(x + 0.5, y, width - 1, height);
      }
    };
    KEYS.forEach((info, i) => { if (!info.black) drawKey(i); });
    KEYS.forEach((info, i) => { if (info.black) drawKey(i); });

    c.fillStyle = '#8a1f3d'; // felt strip
    c.fillRect(0, top - 3, w, 4);

    // Light beams and impact rings: size follows loudness.
    c.globalCompositeOperation = 'lighter';
    KEYS.forEach((info, i) => {
      const k = keys.current[i];
      if (k.glow <= 0.02) return;
      const cx = (info.x + info.width / 2) * unit, v = k.velocity;
      const beam = top * (0.2 + 0.8 * v), width = unit * (0.8 + 1.8 * v);
      const g = c.createLinearGradient(0, top, 0, top - beam);
      g.addColorStop(0, `hsla(${hue(info.midi)}, 95%, 65%, ${(0.35 + 0.6 * v) * k.glow})`);
      g.addColorStop(1, `hsla(${hue(info.midi)}, 95%, 65%, 0)`);
      c.fillStyle = g;
      c.fillRect(cx - width / 2, top - beam, width, beam);
      const age = (t - k.struck) / 1000;
      if (age < 0.45) {
        c.beginPath();
        c.arc(cx, top, unit * (0.5 + age * (6 + 16 * v)), Math.PI, 2 * Math.PI);
        c.strokeStyle = `hsla(${hue(info.midi)}, 95%, 72%, ${(1 - age / 0.45) * v})`;
        c.lineWidth = 1 + 4 * v;
        c.stroke();
      }
    });
    c.globalCompositeOperation = 'source-over';

    // Label every C.
    c.fillStyle = '#6d6779';
    c.font = `${Math.max(7, unit * 0.5)}px system-ui`;
    c.textAlign = 'center';
    for (const info of KEYS) if (info.midi % 12 === 0) {
      c.fillText(`C${info.midi / 12 - 1}`, (info.x + 0.5) * unit, top + length - 6);
    }
  });
  return <canvas ref={ref} className="keyboard" role="img" aria-label="88-key piano keyboard showing the notes heard" />;
}
