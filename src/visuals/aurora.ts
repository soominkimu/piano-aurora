import { dot, glow, hsla, noteHue, pitchPosition, recentNotes, type Painter } from './scene';

export const aurora: Painter = (c, s) => {
  const { w, h, boost } = s;
  for (let r = 0; r < 6; r++) {
    c.beginPath();
    const base = h * (0.25 + 0.1 * r);
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const energy = s.snap.bands[Math.min(23, Math.floor(u * 23))];
      const wave = Math.sin(u * (5 + r) + s.phase * (1 + 0.2 * r)) + 0.5 * Math.sin(u * 13 - s.phase * 1.7 + r);
      const y = base + wave * (6 + energy * h * 0.14 * boost);
      if (i === 0) c.moveTo(0, y); else c.lineTo(u * w, y);
    }
    const hue = s.mood.hues[r % 3];
    c.strokeStyle = hsla(hue, 62, 0.1 + s.snap.level * 0.15);
    c.lineWidth = 14 * boost;
    c.stroke();
    c.strokeStyle = hsla(hue, 72, 0.35 + s.snap.level * 0.5);
    c.lineWidth = 2 * boost;
    c.stroke();
  }

  for (const { note, age } of recentNotes(s, 2.5)) {
    const fade = 1 - age / 2.5, hue = noteHue(note.midi), pos = pitchPosition(note.midi);
    const x = w * (0.05 + 0.9 * pos), y = h * (0.8 - 0.6 * pos);
    c.beginPath();
    c.arc(x, y, (8 + age * 55 * (0.5 + note.velocity)) * boost, 0, Math.PI * 2);
    c.strokeStyle = hsla(hue, 65, fade * 0.6);
    c.lineWidth = (2 + 4 * fade) * boost;
    c.stroke();
    glow(c, x, y, (10 + 30 * note.velocity * fade) * boost, hue, fade);
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + note.id;
      const reach = age * boost * (40 + ((note.id * 31 + i * 17) % 50));
      dot(c, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach + 0.5 * s.mood.gravity * age * age, 2.5 * fade * boost, hsla(hue, 65, fade));
    }
  }
};
