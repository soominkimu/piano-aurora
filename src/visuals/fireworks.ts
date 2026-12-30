import { dot, glow, hsla, noteHue, pitchPosition, random, recentNotes, type Painter } from './scene';

/** Every note launches a rocket. Louder notes make bigger bursts. */
export const fireworks: Painter = (c, s) => {
  const { w, h, boost } = s;
  const rise = 0.25, life = 2.2;
  for (const { note, age } of recentNotes(s, rise + life)) {
    const hue = noteHue(note.midi);
    const x = w * (0.1 + 0.8 * pitchPosition(note.midi) + 0.08 * (random(note.id) - 0.5));
    const top = h * (0.18 + 0.35 * random(note.id * 2.3));
    if (age < rise) {
      const y = h - (h - top) * (age / rise);
      c.fillStyle = hsla(hue, 75, 0.8);
      c.fillRect(x - boost, y, 2 * boost, h * 0.08);
      continue;
    }
    const t = (age - rise) / life, fade = (1 - t) ** 1.5;
    const spread = (1 - (1 - t) ** 3) * Math.min(w, h) * (0.14 + 0.3 * note.velocity);
    const fall = h * 0.12 * t * t;
    const sparks = 18 + Math.round(30 * note.velocity);
    if (t < 0.25) glow(c, x, top, spread * 1.2, hue, 0.5 * (1 - t * 4));
    for (let i = 0; i < sparks; i++) {
      const a = (i / sparks) * Math.PI * 2 + note.id;
      const reach = spread * (i % 3 === 0 ? 0.6 : 1) * (0.85 + 0.3 * random(i + note.id));
      const px = x + Math.cos(a) * reach, py = top + Math.sin(a) * reach + fall;
      c.strokeStyle = hsla(hue, 65, fade * 0.6);
      c.lineWidth = boost;
      c.beginPath(); c.moveTo(x + Math.cos(a) * reach * 0.8, top + Math.sin(a) * reach * 0.8 + fall); c.lineTo(px, py); c.stroke();
      dot(c, px, py, 2.2 * fade * boost, hsla((hue + (i % 2) * 40) % 360, 75, fade));
    }
  }
};
