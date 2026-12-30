import { dot, glow, hsla, noteHue, pitchPosition, random, recentNotes, type Painter } from './scene';

/** A night sky: notes light up as stars, joined into constellations. */
export const stars: Painter = (c, s) => {
  const { w, h, boost } = s;
  for (let i = 0; i < 160; i++) {
    const twinkle = 0.5 + 0.5 * Math.sin(s.phase * (1 + random(i + 3) * 3) + i);
    const size = (0.5 + random(i + 7) * 1.4) * (1 + s.snap.level * 0.8);
    dot(c, random(i) * w, random(i + 1000) * h * 0.86, size, hsla(215, 88, 0.2 + 0.6 * twinkle));
  }
  glow(c, w * 0.84, h * 0.16, Math.min(w, h) * (0.2 + 0.08 * s.snap.level), s.mood.hues[0], 0.35);
  dot(c, w * 0.84, h * 0.16, Math.min(w, h) * 0.055, 'hsla(48, 90%, 88%, .95)');

  let previous: { x: number; y: number; start: number } | null = null;
  for (const { note, age } of recentNotes(s, 6)) {
    const fade = 1 - age / 6, hue = noteHue(note.midi);
    const x = w * (0.06 + 0.88 * random(note.id * 3.7) * 0.35 + 0.57 * pitchPosition(note.midi));
    const y = h * (0.72 - 0.56 * pitchPosition(note.midi) + 0.12 * (random(note.id * 9.1) - 0.5));
    if (previous && note.start - previous.start < 1.2) {
      c.beginPath();
      c.moveTo(previous.x, previous.y);
      c.lineTo(x, y);
      c.strokeStyle = hsla(210, 85, fade * 0.45);
      c.lineWidth = boost;
      c.stroke();
    }
    previous = { x, y, start: note.start };
    const r = (3 + 8 * note.velocity) * boost * (1 + 0.8 * Math.max(0, 0.5 - age));
    glow(c, x, y, r * 4, hue, fade * 0.8);
    c.beginPath(); // four-pointed star
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, reach = i % 2 ? r * 0.35 : r * (1.3 + 0.2 * Math.sin(s.phase * 4 + note.id));
      c.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
    }
    c.fillStyle = hsla(hue, 86, fade);
    c.fill();
    // Loud notes also send a shooting star across the sky.
    if (note.velocity > 0.55 && age < 1.1) {
      const sx = random(note.id) * w * 0.7 + age * w * 0.5, sy = random(note.id + 5) * h * 0.3 + age * h * 0.3;
      const g = c.createLinearGradient(sx - w * 0.16, sy - h * 0.096, sx, sy);
      g.addColorStop(0, hsla(hue, 80, 0));
      g.addColorStop(1, hsla(hue, 90, 1 - age / 1.1));
      c.strokeStyle = g;
      c.lineWidth = 2.5 * boost;
      c.beginPath(); c.moveTo(sx - w * 0.16, sy - h * 0.096); c.lineTo(sx, sy); c.stroke();
    }
  }
  // Rolling hills along the bottom.
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = 'rgba(3, 4, 12, .9)';
  c.beginPath();
  c.moveTo(0, h);
  for (let i = 0; i <= 30; i++) c.lineTo((i / 30) * w, h * (0.9 + 0.035 * Math.sin(i * 0.5) + 0.02 * Math.sin(i * 1.3)));
  c.lineTo(w, h);
  c.fill();
};
