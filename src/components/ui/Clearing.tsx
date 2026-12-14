import { useEffect, useRef } from 'react';
import { drawTraveller } from '../game/renderers/PlayerRenderer';
import { glow, grain, motes, vignette } from '../game/renderers/EffectsRenderer';
import { bank, bough, fern, layer, roots, seedRandom } from '../game/renderers/Silhouettes';

const height = 850;
const floor = 643;

function ledge(width: number, hero: number, scale: number) {
  const ctx = layer(width, height, scale);
  const rng = seedRandom(322);
  const edge = hero + 80;
  const ground = (x: number) => {
    const dx = x - hero;
    return floor + Math.min(116, Math.max(0, -dx - 32) * .31) + Math.min(1, Math.abs(dx) * .022) *
      (Math.sin(dx * .04) * 3 + Math.sin(dx * .015) * 8 + Math.sin(dx * .12) * 1.6);
  };
  ctx.fillStyle = '#030303';
  ctx.lineCap = 'round';
  bank(ctx, 563, 0, edge, ground, null, x => Math.min(27, 1 + Math.abs(x - hero) * .3));
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, ground(0) - 1);
  for (let x = 0; x <= edge; x += 2) ctx.lineTo(x, ground(x) + 2);
  ctx.lineTo(edge, ground(edge));
  for (const [x, y] of [[4, 23], [-15, 27], [-9, 36], [-32, 37], [-56, 60], [-71, 58], [-79, 94],
    [-83, 94], [-93, 125], [-124, 163], [-125, 188], [-167, 226]]) {
    ctx.lineTo(edge + x, floor + y);
  }
  ctx.lineTo(edge - 167, height);
  ctx.fill();
  for (let i = 0; i < 10; i++) roots(ctx, rng, edge - rng() * 110, floor + 18, 28 + rng() * 119, 5);
  for (let i = 0; i < 29; i++) {
    const x = hero - 134 - rng() * hero;
    fern(ctx, rng, x, ground(x) + 5, 20 + rng() ** 2 * 76);
  }
  for (let i = 0; i < 5; i++) bough(ctx, rng, hero - 245 - rng() * 160, floor + 140, 86 + rng() * 154, -2.5 + rng() * 1.8, 3);
  const lip = Math.max(edge + 62, width * .892);
  if (lip < width) {
    const right = (x: number) => floor + 104 - (x - lip) * .44 + Math.sin(x * .055) * 7;
    bank(ctx, 82, lip, width, right, height, () => 31);
    for (let i = 0; i < 7; i++) {
      const x = lip + rng() * (width - lip);
      fern(ctx, rng, x, right(x) + 1, 26 + rng() * 78);
    }
    bough(ctx, rng, width, floor + 30, Math.min(154, width * .118), -2.45, 3);
    roots(ctx, rng, lip, right(lip) + 6, 135, 9);
  }
  return ctx.canvas;
}

function moth(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  ctx.save();
  ctx.translate(x + 14 * Math.sin(t * .81), y + Math.sin(t * 1.54) * 9);
  ctx.rotate(Math.sin(t) * .4 - .3);
  glow(ctx, 0, 0, 36, .42);
  glow(ctx, 0, 0, 13, .75);
  ctx.fillStyle = 'white';
  ctx.shadowColor = 'white';
  ctx.shadowBlur = 7;
  ctx.scale(.7 + .35 * Math.cos(t * 16), 1);
  ctx.fill(new Path2D('M0 0 Q-2 -8 -9 -8 Q-9 -2 -5 0 Q-7 6 0 1 Q7 6 5 0 Q9 -2 9 -8 Q3 -8 0 0'));
  ctx.restore();
}

export function Clearing() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d', { alpha: false })!;
    const background = new Image();
    background.src = '/scenes/clearing.jpg';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = -Infinity;
    let width: number, hero: number, scale: number;
    let earth: HTMLCanvasElement;
    function paint(now: number) {
      frame = requestAnimationFrame(paint);
      if (now - last < (reduced.matches ? 500 : 1000 / 40)) return;
      last = now;
      const time = reduced.matches ? 0 : now / 1000;
      const portrait = width < 790;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const w = Math.max(width, height * 1.63);
      const h = Math.max(height, w * .545);
      if (background.naturalWidth) ctx.drawImage(background, (width - w) * .69, (height - h) * .59, w, h);
      ctx.save();
      ctx.translate(hero, floor - 65);
      ctx.scale(1.4, .75);
      glow(ctx, Math.sin(time * .21) * 59, 35, 282, .19 + Math.sin(time * .63) * .065);
      ctx.restore();
      const shade = ctx.createLinearGradient(0, 0, portrait ? 0 : width * .66, portrait ? height * .64 : 0);
      shade.addColorStop(0, '#0009');
      shade.addColorStop(.56, '#0006');
      shade.addColorStop(1, '#0000');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, width, height);
      motes(ctx, width, height, time);
      ctx.save();
      ctx.translate(hero, floor + 2);
      const size = portrait ? 1.86 : 2.28;
      ctx.scale(size, size);
      drawTraveller(ctx, time);
      ctx.restore();
      moth(ctx, hero + (portrait ? 62 : 99), floor - (portrait ? 119 : 143), time);
      ctx.drawImage(earth, 0, 0, width, height);
      vignette(ctx, width, height, true);
      grain(ctx, time);
    }
    function sizeScene() {
      const ratio = canvas.clientWidth / canvas.clientHeight;
      if (!ratio) return;
      width = height * ratio;
      hero = width * (ratio < .93 ? .635 : .668);
      scale = Math.min(2.5, 2600 / width, canvas.clientHeight * devicePixelRatio / height);
      canvas.width = Math.round(scale * width);
      canvas.height = Math.round(scale * height);
      earth = ledge(width, hero, scale);
      last = -Infinity;
    }
    const resize = new ResizeObserver(sizeScene);
    resize.observe(canvas);
    sizeScene();
    frame = requestAnimationFrame(paint);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return <canvas className="scene" ref={ref} aria-hidden="true" />;
}
