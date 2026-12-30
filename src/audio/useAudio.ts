import { useCallback, useEffect, useRef, useState } from 'react';
import { Analyzer, HOP_SECONDS } from './analyzer';
import { playDemo, type DemoName } from './demo';
import { WINDOW } from './pitch';
import { emptySnapshot, type Snapshot } from '../types';

export type Source = { kind: 'mic' } | { kind: 'demo'; name: DemoName } | { kind: 'file'; file: File };

export function useAudio() {
  const [snapshot, setSnapshot] = useState<Snapshot>(emptySnapshot);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const cleanup = useRef<() => void>(() => {});
  const session = useRef(0);

  const stop = useCallback(() => {
    session.current++;
    cleanup.current();
    cleanup.current = () => {};
    setRunning(false);
  }, []);

  const start = useCallback(async (source: Source) => {
    stop();
    setError('');
    const mine = session.current;
    // Must be created inside the tap, or iOS keeps the audio suspended.
    const ctx = new AudioContext();
    let timer = 0;
    let stream: MediaStream | undefined;
    let lock: WakeLockSentinel | undefined;
    cleanup.current = () => {
      window.clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      void lock?.release();
      void ctx.close();
    };
    try {
      await ctx.resume();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = WINDOW;
      let endAt = Infinity;
      if (source.kind === 'mic') {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('The microphone needs HTTPS (or localhost).');
        const s = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
        if (mine !== session.current) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        const mute = ctx.createGain();
        mute.gain.value = 0;
        ctx.createMediaStreamSource(s).connect(analyser).connect(mute).connect(ctx.destination);
      } else {
        // Notes are recognised about 0.1 s after they start, so hold the sound back to match the keys.
        const delay = ctx.createDelay();
        delay.delayTime.value = 0.1;
        analyser.connect(delay).connect(ctx.destination);
        if (source.kind === 'demo') endAt = ctx.currentTime + playDemo(ctx, source.name, analyser);
        else {
          const audio = await ctx.decodeAudioData(await source.file.arrayBuffer());
          if (mine !== session.current) return;
          const player = ctx.createBufferSource();
          player.buffer = audio;
          player.connect(analyser);
          player.start();
          endAt = ctx.currentTime + audio.duration + 1;
        }
      }
      if (mine !== session.current) return;
      const analyzer = new Analyzer(ctx.sampleRate);
      const samples = new Float32Array(WINDOW);
      timer = window.setInterval(() => {
        if (ctx.currentTime > endAt) { stop(); return; }
        analyser.getFloatTimeDomainData(samples);
        setSnapshot(analyzer.process(samples, ctx.currentTime));
      }, HOP_SECONDS * 1000);
      setRunning(true);
      navigator.wakeLock?.request('screen').then((l) => {
        if (mine === session.current) lock = l; else void l.release();
      }).catch(() => {});
    } catch (e) {
      if (mine !== session.current) return;
      stop();
      setError(e instanceof Error ? e.message : 'Could not start audio.');
    }
  }, [stop]);

  useEffect(() => stop, [stop]);
  return { snapshot, running, error, start, stop };
}
