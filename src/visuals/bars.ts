import { hsla, noteHue, pitchPosition, recentNotes, type Painter } from './scene';

const COUNT = 24;

/** Rainbow spectrum bars with falling caps and a reflection. */
export function makeBars(): Painter {
  const peaks = new Array<number>(COUNT).fill(0);
  const shown = new Array<number>(COUNT).fill(0);
  return (c, s) => {
    const { w, h } = s;
    const floor = h * 0.78, slot = w / COUNT, width = slot * 0.76;
    for (let i = 0; i < COUNT; i++) {
      const target = s.snap.bands[i] ** 1.6;
      shown[i] += (target - shown[i]) * (target > shown[i] ? 0.45 : 0.12);
      peaks[i] = Math.max(shown[i], peaks[i] - 0.006);
      const height = Math.max(3, shown[i] * floor * 0.95);
      const x = i * slot + (slot - width) / 2;
      const hue = (s.mood.hues[0] + (i / COUNT) * 280) % 360;
      const g = c.createLinearGradient(0, floor, 0, floor - height);
      g.addColorStop(0, hsla(hue, 45, 0.6));
      g.addColorStop(1, hsla((hue + 60) % 360, 68, 1));
      c.fillStyle = g;
      c.beginPath();
      c.roundRect(x, floor - height, width, height, [width / 2, width / 2, 0, 0]);
      c.fill();
      c.fillStyle = hsla(hue, 85, 0.9);
      c.fillRect(x, floor - peaks[i] * floor * 0.95 - 8, width, 3);
      c.fillStyle = hsla(hue, 55, 0.18); // reflection
      c.fillRect(x, floor + 3, width, height * 0.25);
    }
    // Each struck note sends a column of light up from its place.
    for (const { note, age } of recentNotes(s, 0.9)) {
      const x = w * (0.03 + 0.94 * pitchPosition(note.midi));
      const beam = slot * (0.6 + 1.8 * note.velocity);
      const g = c.createLinearGradient(0, floor, 0, 0);
      g.addColorStop(0, hsla(noteHue(note.midi), 70, (1 - age / 0.9) * (0.3 + 0.6 * note.velocity)));
      g.addColorStop(1, hsla(noteHue(note.midi), 70, 0));
      c.fillStyle = g;
      c.fillRect(x - beam / 2, 0, beam, floor);
    }
  };
}
