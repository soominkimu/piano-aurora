import { useMemo, useRef, useState } from 'react';
import { moodStyle, type Snapshot } from '../types';
import { STYLES } from '../visuals';
import { audioNow, useCanvas } from './useCanvas';

const KEY = 'piano-aurora-style';
const savedStyle = () => {
  try { return Math.max(0, STYLES.findIndex((s) => s.name === localStorage.getItem(KEY))); } catch { return 0; }
};

export function Visualizer({ snapshot, running }: { snapshot: Snapshot; running: boolean }) {
  const [index, setIndex] = useState(savedStyle);
  const paint = useMemo(() => STYLES[index].make(), [index]);
  const clock = useRef({ last: 0, phase: 0 });

  const ref = useCanvas((c, w, h, t) => {
    const mood = moodStyle[snapshot.mood];
    const k = clock.current;
    if (k.last) k.phase += Math.min(0.1, (t - k.last) / 1000) * mood.speed;
    k.last = t;
    c.globalCompositeOperation = 'lighter';
    paint(c, {
      w, h, mood, snap: snapshot, phase: k.phase,
      boost: Math.min(w, h) < 600 ? 1.8 : 1,
      now: audioNow(snapshot.time, snapshot.stamp, running),
    });
    c.globalCompositeOperation = 'source-over';
  });

  const next = () => {
    const i = (index + 1) % STYLES.length;
    setIndex(i);
    try { localStorage.setItem(KEY, STYLES[i].name); } catch { /* private browsing */ }
  };

  return (
    <button className="visualizer" onClick={next} aria-label={`Visual style: ${STYLES[index].name}. Tap to change.`}>
      <canvas ref={ref} />
      <span>✨ {STYLES[index].name}</span>
    </button>
  );
}
