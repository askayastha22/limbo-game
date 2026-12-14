import { useLayoutEffect, useRef } from 'react';
import { seedRandom } from '../game/renderers/Silhouettes';

// Hand-cut condensed lettering. Distress once at print resolution, independent
// of the moving film grain, so the wear stays fixed on each letter.
const letters = [
  'M51 28 H34 V22 Q34 15 26 15 Q18 15 18 23 C18 40 52 45 52 73 Q52 100 26 100 Q0 100 0 74 V66 H17 V75 Q17 85 26 85 Q35 85 35 75 C35 56 1 54 1 25 Q1 0 26 0 Q51 0 51 24 Z',
  'M76 1 H94 V40 H112 V1 H130 V99 H112 V57 H94 V99 H76 Z',
  'M152 99 L171 1 H193 L212 99 H193 L190 79 H173 L170 99 Z M175 64 H188 L181.5 22 Z',
  'M234 1 H261 Q289 1 289 30 V71 Q289 99 261 99 H234 Z M252 17 V83 H260 Q271 83 271 70 V30 Q271 17 260 17 Z',
  'M314 27 Q314 0 342 0 Q370 0 370 27 V73 Q370 100 342 100 Q314 100 314 73 Z M332 27 V73 Q332 84 342 84 Q352 84 352 73 V27 Q352 16 342 16 Q332 16 332 27 Z',
  'M392 1 H410 L418 67 L428 1 H444 L454 67 L462 1 H480 L464 99 H445 L436 40 L427 99 H408 Z',
];

export function Wordmark() {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    const rng = seedRandom(9012);
    ctx.save();
    ctx.scale(4, 4);
    ctx.translate(1, 1);
    const ink = ctx.createLinearGradient(0, 0, 0, 100);
    ink.addColorStop(0, '#fafaf7');
    ink.addColorStop(1, '#c8c8c5');
    ctx.fillStyle = ink;
    for (const path of letters) ctx.fill(new Path2D(path), 'evenodd');
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 35000; i++) {
      const x = rng() * 480;
      const y = rng() * 100;
      const r = .13 + .8 * rng() ** 8;
      ctx.globalAlpha = .18 + rng() * .68;
      ctx.fillRect(x, y, r, r * (i % 47 === 0 ? 6 : 1));
      if (i % 14 === 0) {
        for (let j = 0; j < 12; j++) ctx.fillRect(x + rng() * 3, y + rng() * 2, r * .79, r * .8);
      }
    }
    ctx.restore();
  }, []);
  return <h1 aria-label="Shadow"><canvas width={1928} height={408} aria-hidden="true" ref={ref} /></h1>;
}
