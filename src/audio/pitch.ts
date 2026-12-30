/** FFT plus iterative harmonic matching. Good for single notes and simple chords. */
export const WINDOW = 8192;
export const FFT_SIZE = 16384;

const hann = Float64Array.from({ length: WINDOW }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WINDOW - 1)));

export function spectrum(x: Float32Array): Float64Array {
  const n = FFT_SIZE;
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < Math.min(x.length, WINDOW); i++) re[i] = x[i] * hann[i];
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len, wr = Math.cos(angle), wi = Math.sin(angle);
    for (let start = 0; start < n; start += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = start + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const next = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = next;
      }
    }
  }
  const mag = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) mag[i] = Math.hypot(re[i], im[i]) * (4 / WINDOW);
  return mag;
}

export function detect(mag: Float64Array, sampleRate: number, maxNotes = 6): { midi: number; amp: number }[] {
  const binHz = sampleRate / FFT_SIZE;
  const low = Math.floor(25 / binHz), high = Math.floor(5000 / binHz);
  let top = 0;
  for (let i = low; i < high; i++) top = Math.max(top, mag[i]);
  if (top < 0.002) return [];
  const threshold = Math.max(top * 0.04, 0.001);

  const freqs: number[] = [], amps: number[] = [];
  for (let i = 8; i < high; i++) {
    const m = mag[i];
    if (m <= threshold) continue;
    let isPeak = true;
    for (let k = i - 4; k <= i + 4; k++) if (mag[k] > m) { isPeak = false; break; }
    if (!isPeak) continue;
    const a = Math.log(mag[i - 1] + 1e-12), b = Math.log(m + 1e-12), c = Math.log(mag[i + 1] + 1e-12);
    freqs.push((i + (0.5 * (a - c)) / (a - 2 * b + c)) * binHz);
    amps.push(m);
  }

  const result: { midi: number; amp: number }[] = [];
  let firstScore = 0;
  for (let n = 0; n < maxNotes; n++) {
    let best: { score: number; midi: number; used: [number, number][]; fund: number } | null = null;
    const loudest = Math.max(0, ...amps);
    for (let midi = 21; midi <= 108; midi++) {
      if (result.some((r) => r.midi === midi)) continue;
      const f0 = 440 * 2 ** ((midi - 69) / 12);
      let score = 0, fund = 0;
      const used: [number, number][] = [];
      for (let h = 1; h <= 8; h++) {
        // Piano strings are slightly stiff, so upper partials run sharp.
        const target = f0 * h * Math.sqrt(1 + 0.0003 * h * h);
        let hit = -1;
        for (let k = 0; k < freqs.length; k++) {
          if (Math.abs(freqs[k] / target - 1) < 0.025 && (hit < 0 || amps[k] > amps[hit])) hit = k;
        }
        if (hit < 0) continue;
        score += amps[hit] ** 0.6 / Math.sqrt(h);
        used.push([hit, h]);
        if (h === 1) fund = amps[hit];
      }
      // The extreme registers are rarely played and easy to mistake, so they need stronger evidence.
      const share = midi < 36 || midi > 96 ? 0.6 : 0.12;
      if (fund < loudest * share || fund < threshold) continue;
      if (!best || score > best.score) best = { score, midi, used, fund };
    }
    if (!best) break;
    if (n === 0) firstScore = best.score;
    if (best.score < firstScore * 0.3) break;
    result.push({ midi: best.midi, amp: best.fund });
    for (const [k, h] of best.used) amps[k] = h === 1 ? 0 : Math.max(0, amps[k] - best.fund / h ** 0.8);
  }
  return result;
}
