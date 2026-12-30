import { useRef } from 'react';
import { moodStyle, type Snapshot } from '../types';
import { audioNow, useCanvas } from './useCanvas';

export function Visualizer({ snapshot, running }: { snapshot: Snapshot; running: boolean }) {
  const clock = useRef({ last: 0, phase: 0 });
  const ref = useCanvas((c, w, h, t) => {
    const style = moodStyle[snapshot.mood];
    const k = clock.current;
    if (k.last) k.phase += Math.min(0.1, (t - k.last) / 1000) * style.speed;
    k.last = t;
    const now = audioNow(snapshot.time, snapshot.stamp, running);
    c.globalCompositeOperation = 'lighter';

    for (let r = 0; r < 6; r++) {
      c.beginPath();
      const base = h * (0.25 + 0.1 * r);
      for (let i = 0; i <= 60; i++) {
        const u = i / 60;
        const energy = snapshot.bands[Math.min(23, Math.floor(u * 23))];
        const wave = Math.sin(u * (5 + r) + k.phase * (1 + 0.2 * r)) + 0.5 * Math.sin(u * 13 - k.phase * 1.7 + r);
        const y = base + wave * (6 + energy * h * 0.14);
        if (i === 0) c.moveTo(0, y); else c.lineTo(u * w, y);
      }
      const hue = style.hues[r % 3];
      c.strokeStyle = `hsla(${hue}, 90%, 62%, ${0.1 + snapshot.level * 0.15})`;
      c.lineWidth = 14;
      c.stroke();
      c.strokeStyle = `hsla(${hue}, 90%, 72%, ${0.35 + snapshot.level * 0.5})`;
      c.lineWidth = 2;
      c.stroke();
    }

    for (const note of snapshot.notes) {
      const age = now - note.start;
      if (age < 0 || age > 2.5) continue;
      const fade = 1 - age / 2.5;
      // Colour follows the circle of fifths, so related notes look related.
      const colour = (a: number) => `hsla(${((note.midi * 7) % 12) * 30}, 90%, 65%, ${a})`;
      const pos = Math.max(0, Math.min(1, (note.midi - 36) / 60));
      const x = w * (0.05 + 0.9 * pos), y = h * (0.8 - 0.6 * pos);

      c.beginPath();
      c.arc(x, y, 8 + age * 55 * (0.5 + note.strength), 0, Math.PI * 2);
      c.strokeStyle = colour(fade * 0.6);
      c.lineWidth = 2 + 4 * fade;
      c.stroke();

      const core = 10 + 30 * note.strength * fade;
      const glow = c.createRadialGradient(x, y, 0, x, y, core);
      glow.addColorStop(0, colour(fade));
      glow.addColorStop(1, colour(0));
      c.fillStyle = glow;
      c.beginPath();
      c.arc(x, y, core, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = colour(fade);
      for (let s = 0; s < 10; s++) {
        const angle = (s / 10) * Math.PI * 2 + note.id;
        const reach = age * (40 + ((note.id * 31 + s * 17) % 50));
        c.beginPath();
        c.arc(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach + 0.5 * style.gravity * age * age, 2.5 * fade, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
  return <canvas ref={ref} className="visualizer" role="img" aria-label="Animated sound visualization" />;
}
