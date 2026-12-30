import { dot, glow, hsla, noteHue, recentNotes, type Painter } from './scene';

/** A turning flower: petals follow the sound, and each note opens in its own direction. */
export const bloom: Painter = (c, s) => {
  const { w, h, boost } = s;
  const cx = w / 2, cy = h / 2, size = Math.min(w, h) / 2;
  glow(c, cx, cy, size * (0.35 + 0.5 * s.snap.level), s.mood.hues[1], 0.45);
  for (let layer = 0; layer < 3; layer++) {
    const hue = s.mood.hues[layer], turn = s.phase * 0.15 * (layer % 2 ? -1 : 1) + layer * 0.26;
    c.beginPath();
    for (let i = 0; i <= 96; i++) {
      const band = i % 48 < 24 ? i % 48 : 47 - (i % 48); // mirrored, so the shape closes smoothly
      const a = (i / 96) * Math.PI * 2 + turn;
      const petal = Math.abs(Math.sin((i / 96) * Math.PI * (8 + layer * 2)));
      const r = size * (0.16 + 0.13 * layer + (0.06 + 0.34 * s.snap.bands[band]) * petal);
      c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    c.fillStyle = hsla(hue, 60, 0.1);
    c.fill();
    c.strokeStyle = hsla(hue, 72, 0.8);
    c.lineWidth = 2 * boost;
    c.stroke();
  }
  for (const { note, age } of recentNotes(s, 2)) {
    const fade = 1 - age / 2, hue = noteHue(note.midi);
    const a = ((note.midi * 7) % 12) / 12 * Math.PI * 2 - Math.PI / 2;
    const reach = size * (0.3 + 0.65 * (1 - (1 - age / 2) ** 3));
    const r = (5 + 22 * note.velocity) * boost * fade;
    for (let m = 0; m < 4; m++) { // four-fold symmetry
      const angle = a + (m * Math.PI) / 2 + s.phase * 0.05;
      const x = cx + Math.cos(angle) * reach, y = cy + Math.sin(angle) * reach;
      glow(c, x, y, r * 2.2, hue, fade);
      dot(c, x, y, r * 0.3, hsla(hue, 85, fade));
    }
  }
};
