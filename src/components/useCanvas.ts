import { useEffect, useRef } from 'react';

type Draw = (c: CanvasRenderingContext2D, width: number, height: number, frameTime: number) => void;

/** Redraws every frame at the screen's pixel density. */
export function useCanvas(draw: Draw) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  latest.current = draw;
  useEffect(() => {
    let frame = 0;
    const loop = (t: number) => {
      const canvas = ref.current, c = canvas?.getContext('2d');
      if (canvas && c && canvas.clientWidth && canvas.clientHeight) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);
        latest.current(c, w, h, t);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);
  return ref;
}

export const audioNow = (time: number, stamp: number, running: boolean) =>
  time + (running ? (performance.now() - stamp) / 1000 : 0);
