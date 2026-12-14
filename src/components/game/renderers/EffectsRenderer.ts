import type { LevelData } from '../../../types/game';
import { weatherAt } from '../../../game/weather';
import { layer, seedRandom } from './Silhouettes';

type Context = CanvasRenderingContext2D;
const random = seedRandom(1729);
const dust = Array.from({ length: 164 }, () => ({
  x: random(), y: random(), depth: random(), phase: random() * 6.28,
}));

let stormTime = -Infinity;
let weather: 'rain' | 'snow' | 'sunny' | 'indoor' = 'sunny';
let intensity = 1;

export function getCurrentWeather() {
  return { type: weather, intensity };
}

export function triggerLightning() {
  if (weather === 'rain') stormTime = performance.now();
}

function wrap(x: number) {
  return x - Math.floor(x);
}

// A slow weather cycle, with crossfades for the ambient audio.
export function renderWeather(ctx: Context, w: number, h: number, time: number, camera: number, theme: LevelData['theme']) {
  const conditions = weatherAt(time, theme);
  weather = conditions.type;
  intensity = conditions.intensity;
  if (weather === 'indoor' || weather === 'sunny') return;

  ctx.save();
  const rain = weather === 'rain';
  if (rain) {
    ctx.fillStyle = `rgba(10,10,10,${.2 * intensity})`;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(255,255,255,${.28 * Math.exp((stormTime - performance.now()) / 160)})`;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.strokeStyle = '#fff';
  for (const p of dust) {
    const x = wrap(p.x - camera * .0004 - time * .032 + Math.sin(time + p.phase) * (rain ? 0 : .023)) * w;
    const y = wrap(p.y + time * (rain ? 1.2 : .084) * (.6 + p.depth)) * h;
    ctx.globalAlpha = intensity * p.depth * (rain ? .22 : .65);
    ctx.lineWidth = rain ? .65 : 2 * p.depth;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rain ? .85 : .1), y - (rain ? 15 : 1.7));
    ctx.stroke();
  }
  ctx.restore();
}

export function glow(ctx: Context, x: number, y: number, radius: number, opacity: number) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, `rgba(255,255,255,${opacity})`);
  light.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function motes(ctx: Context, w: number, h: number, time: number, camera = 0) {
  ctx.save();
  for (const p of dust) {
    const drift = time * (.13 + p.depth * .21) + p.phase;
    const x = wrap(p.x - time * .006 + .016 * Math.sin(drift) - camera / w * (.3 + p.depth)) * w;
    const y = wrap(p.y - time * .009 + .016 * Math.cos(drift * 2)) * h;
    const size = .25 + p.depth ** 4 * 1.6;
    ctx.globalAlpha = (.32 + .27 * Math.sin(drift * 2.4)) * Math.min(1, (1 - y) * 6, y * 6);
    if (size > 1.36) glow(ctx, x, y, size * 3.7, .46);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function vignette(ctx: Context, width: number, height: number, menu = false) {
  ctx.save();
  ctx.scale(width, height);
  const shade = ctx.createRadialGradient(menu ? .63 : .5, .55, .13, .5, .5, .71);
  shade.addColorStop(0, '#0000');
  shade.addColorStop(.58, menu ? '#0002' : '#0004');
  shade.addColorStop(1, menu ? '#000e' : '#000d');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1, 1);
  ctx.restore();
}

let noise: HTMLCanvasElement | undefined;

export function grain(ctx: Context, time: number) {
  if (!noise) {
    const tile = layer(192, 192);
    const pixels = tile.createImageData(192, 192);
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = random() < .55 ? 0 : 255;
      pixels.data[i + 3] = random() ** 2 * 18;
    }
    tile.putImageData(pixels, 0, 0);
    noise = tile.canvas;
  }
  const frame = Math.floor(time * 15);
  ctx.save();
  ctx.resetTransform();
  ctx.translate(-(frame * 37 % 192), -(frame * 67 % 192));
  ctx.fillStyle = ctx.createPattern(noise, 'repeat')!;
  ctx.fillRect(0, 0, ctx.canvas.width + 192, ctx.canvas.height + 192);
  ctx.restore();
}
