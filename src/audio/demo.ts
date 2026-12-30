/** Two short original pieces, synthesized so the app can be tried without a piano. */
export type DemoName = 'playful' | 'melancholy' | 'chords';
export interface DemoNote { midi: number; at: number; length: number; gain: number }

export function demoPiece(name: DemoName): { notes: DemoNote[]; duration: number } {
  if (name === 'chords') {
    // C, Am, F, G7 twice: a bass note under a three-note chord.
    const bars = [[48, 60, 64, 67], [45, 60, 64, 69], [41, 60, 65, 69], [43, 59, 62, 65, 67]];
    // The second time round is louder, to show the keyboard's response to volume.
    const chordNotes = [...bars, ...bars].flatMap((bar, i) =>
      bar.map((midi) => ({ midi, at: i * 1.6, length: 1.5, gain: i < 4 ? 0.04 : 0.16 })));
    return { notes: chordNotes, duration: 8 * 1.6 };
  }
  const playful = name === 'playful';
  const melody = playful
    ? [72, 76, 79, 76, 74, 77, 81, 77, 76, 79, 84, 79, 77, 74, 71, 72]
    : [69, 72, 71, 69, 68, 71, 69, 64, 65, 69, 67, 65, 64, 68, 71, 69];
  const step = playful ? 0.24 : 0.75;
  const notes: DemoNote[] = [];
  for (let pass = 0; pass < 2; pass++) {
    melody.forEach((midi, i) => {
      notes.push({ midi, at: (pass * melody.length + i) * step, length: step * (playful ? 0.45 : 0.96), gain: playful ? 0.2 : 0.11 });
    });
  }
  return { notes, duration: melody.length * 2 * step };
}

export function playDemo(ctx: AudioContext, name: DemoName, out: AudioNode): number {
  const { notes, duration } = demoPiece(name);
  const wave = ctx.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0.45, 0.25, 0.15, 0.08, 0.04]));
  const t0 = ctx.currentTime + 0.15;
  for (const n of notes) {
    const osc = ctx.createOscillator(), env = ctx.createGain();
    const start = t0 + n.at, stop = start + n.length;
    osc.setPeriodicWave(wave);
    osc.frequency.value = 440 * 2 ** ((n.midi - 69) / 12);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(n.gain, start + 0.01);
    env.gain.exponentialRampToValueAtTime(n.gain * 0.35, stop - 0.02);
    env.gain.linearRampToValueAtTime(0, stop);
    osc.connect(env).connect(out);
    osc.start(start);
    osc.stop(stop);
  }
  return duration + 1;
}
