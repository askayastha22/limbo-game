import { useEffect, useEffectEvent } from 'react';

export function useGameLoop(callback: (deltaTime: number) => void, isRunning: boolean) {
  const step = useEffectEvent(callback);
  useEffect(() => {
    if (!isRunning) return;
    const interval = 1000 / 60;
    let previous = performance.now();
    let remaining = 0;
    let frame: number;
    function animate(now: number) {
      remaining += Math.min(67, now - previous);
      previous = now;
      // Fixed steps keep jump distance and collisions independent of refresh rate.
      while (remaining >= interval) {
        step(interval);
        remaining -= interval;
      }
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [isRunning]);
}
