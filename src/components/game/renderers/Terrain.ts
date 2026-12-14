import { brokenSpan, stonePier, viaductDetails } from './Viaduct';
import type { LevelData, Platform } from '../../../types/game';
import { bank, bough, fern, grass, layer, roots, seedRandom } from './Silhouettes';

type Context = CanvasRenderingContext2D;
const ink = '#030303';

function beam(ctx: Context, x: number, y: number, endX: number, endY: number, width: number) {
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.stroke();
}

function bolts(ctx: Context, width: number, y: number) {
  ctx.fillStyle = '#424242';
  for (let x = 6; x < width; x += 17) {
    ctx.beginPath();
    ctx.arc(x, y, 1.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function steel(ctx: Context, platform: Platform) {
  const { x, y, width: w, height: h } = platform;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#343434';
  if (platform.type === 'moving') {
    for (const u of [8, w - 8]) {
      ctx.fillRect(u, -800, 2, 810);
      ctx.fillRect(u - 2, -16, 6, 18);
    }
  } else {
    for (let u = 22; u < w - 11; u += 124) {
      ctx.fillRect(u - 5, 8, 11, 960 - y);
      beam(ctx, u, 44, u + Math.min(32, w - u), 11, 5);
      ctx.fillRect(u - 9, 53, 19, 6);
    }
    if (w >= 140 && y < 560) {
      for (let u = 10; u < w - 4; u += 45) ctx.fillRect(u, -32, 2.5, 36);
      ctx.fillRect(10, -33, Math.floor((w - 15) / 45) * 45 + 3, 2.6);
      ctx.fillRect(10, -19, Math.floor((w - 15) / 45) * 45 + 3, 1.35);
    }
  }
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, 4);
  ctx.fillRect(3, 5, w - 6, h - 9);
  ctx.fillRect(0, h - 4, w, 4);
  for (let i = 5; i < w - 10; i += 16) ctx.fillRect(i, 3, 10, 4);
  bolts(ctx, w, h * .57);
  ctx.restore();
}

function trestle(ctx: Context, platform: Platform) {
  const { x, y, width: w, height: h } = platform;
  const rng = seedRandom(x);
  ctx.save();
  ctx.translate(x, y);
  if (platform.type === 'one-way' || x === 1300) {
    // Suspended planks can be jumped through from below.
    ctx.fillStyle = '#262626';
    for (const u of [13, w - 12]) {
      const top = u + (rng() - .5) * 37;
      beam(ctx, u, 8, top, -600, 2.3);
      for (let v = 27; v < 420; v += 30 + rng() * 130) {
        const knot = u + (top - u) * v / 600;
        ctx.fillRect(knot - 2.2, -v, 4.4, 5);
        beam(ctx, knot, -v, knot + 6, 11 - v, 1);
      }
    }
  } else {
    const post = w * (.32 + rng() * .38);
    const foot = post + (rng() - .5) * 32;
    const length = 625 - y;
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#292929';
    beam(ctx, post, 3, foot, length, 13);
    beam(ctx, post, 58, w - 9, 10, 7);
    beam(ctx, post, 57, 8, 6, 6);
    if (w > 109) {
      beam(ctx, w - 30, 3, w - 39, length, 6);
      beam(ctx, w - 37, length * .91, post, length * .35, 5);
    }
    ctx.fillStyle = '#464646';
    for (let i = 0; i < 4; i++) beam(ctx, post - 10, 53 + i * 3, post + 9, 49 + i * 3, 1.25);
  }
  ctx.fillStyle = ink;
  bank(ctx, x, 0, w, dx => .95 * Math.sin(dx * .25), 9, dx => dx < w * .3 || dx > w * .79 ? 13 : 4);
  ctx.fillRect(4, 9, w - 10, h - 14);
  beam(ctx, 1, h - 3, w - 1, h - 5, 5);
  roots(ctx, rng, w * .28, h - 9, 22, 8);
  for (const u of [13, w - 13]) {
    ctx.fillRect(u - 6, -2, 11, h + 2);
    ctx.fillStyle = '#232323';
    for (let i = 0; i < 3; i++) beam(ctx, u + 3 * i - 5, 1, u + 3 * i - 2, h, 1.4);
    ctx.fillStyle = ink;
  }
  ctx.restore();
}

function forestEdge(ctx: Context) {
  const rng = seedRandom(115);
  ctx.lineCap = 'round';
  ctx.fillStyle = '#090909';
  ctx.fill(new Path2D(`
    M-360 -300 H-130 L-46 155 Q-39 199 7 218 Q64 237 117 218
    L155 220 L214 190 L253 193 L217 198 L161 228 L109 236
    Q35 266 8 256 Q-39 242 -31 327 L-27 406 L-7 551
    Q-3 589 59 621 L-350 640 Z`));
  for (const x of [29, 57, 83, 137, 160]) {
    roots(ctx, rng, x, x < 100 ? 238 : 221, rng() * 88 + 28, 12);
    bough(ctx, rng, x, x < 100 ? 238 : 226, rng() * 120 + 61, -.9, 3);
  }
  bough(ctx, rng, 195, 204, 165, -.1, 4);
  for (let x = -101; x < 51; x += 12) fern(ctx, rng, x, 614, 53 - x * .84);
}

function earth(ctx: Context, level: LevelData, p: Platform) {
  const x = p.x === 0 ? -360 : p.x;
  const end = p.x + p.width + (p.x + p.width === level.width ? 360 : 0);
  const rng = seedRandom(p.x);
  const surface = (u: number) => p.y + Math.sin(u * .17) * .85 + Math.sin(u * .048) * 1.4;
  const underHazard = (u: number) => level.hazards.some(h => u >= h.x - 13 && u < h.x + h.width + 13);
  ctx.fillStyle = ink;
  bank(ctx, p.x + 3, x, end, surface, 1040, u => {
    if (underHazard(u)) return 2;
    return 5 + 11 * (.5 + .5 * Math.sin(u * .067)) ** 3;
  });
  if (p.x === 0) {
    for (const u of [27, 39, 237, 249, 417, 455, 635, 732]) fern(ctx, rng, u, p.y + 2, 13 + rng() * 18);
    bough(ctx, rng, -11, p.y - 4, 96, -1.24, 3);
  }
  for (const edge of [x, end]) {
    const sign = edge === x ? 1 : -1;
    if (!underHazard(edge)) {
      fern(ctx, rng, edge + 19 * sign, p.y + 2, 22);
      grass(ctx, rng, edge + 6 * sign, p.y + 3, 19);
    }
    roots(ctx, rng, edge + 5 * sign, p.y + 7, 54, 8);
    for (let i = 8; i < 320; i += 7) {
      ctx.beginPath();
      ctx.ellipse(edge, p.y + i, 1 + rng() * 7, 2 + rng() * 13, .7 * rng(), 0, 2 * Math.PI);
      ctx.fill();
    }
  }
}

function foundation(ctx: Context, level: LevelData, p: Platform) {
  const x = p.x || -360;
  const end = p.x + p.width + (p.x + p.width === level.width ? 360 : 0);
  ctx.save();
  ctx.translate(x, p.y);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, end - x, 405);
  ctx.fillStyle = '#1d1d1d';
  ctx.fillRect(0, 4, end - x, 1.4);
  ctx.fillRect(0, 18, end - x, 1.4);
  bolts(ctx, end - x, 11);
  ctx.fillStyle = '#0d0d0d';
  for (let i = 32; i < end - x; i += 150) {
    ctx.fillRect(i, 19, 9, 305);
    beam(ctx, i + 6, 78, i + Math.min(62, end - x - i), 20, 7);
  }
  ctx.restore();
}

// Static art uses world coordinates and is rasterized once per chapter.
export function createTerrain(level: LevelData) {
  const factory = level.theme === 'factory';
  const ctx = layer(level.width + 720, 1220, 1.35);
  ctx.translate(360, 180);
  if (level.theme === 'viaduct') {
    for (const p of level.platforms) if (p.type === 'solid') stonePier(ctx, p, level.width);
    viaductDetails(ctx);
    return ctx.canvas;
  }
  if (!factory) {
    forestEdge(ctx);
    ctx.fillStyle = '#151515';
    ctx.fill(new Path2D('M1590 -190 L1690 -190 L1764 106 L1875 144 L1904 148 L1865 161 L1730 132 L1674 69 Z'));
    bough(ctx, seedRandom(671), 1860, 151, 176, -.58, 3);
    roots(ctx, seedRandom(455), 1755, 121, 83, 14);
  } else {
    ctx.fillStyle = '#141414';
    ctx.fillRect(690, -180, 18, 480);
    ctx.fillRect(666, 282, 68, 11);
    ctx.fillRect(-75, -180, 72, 804);
    for (let y = 0; y < 580; y += 95) ctx.fillRect(-92, y, 102, 15);
  }
  // Draw supports from the upper walkways down, with soil covering their bases.
  for (const p of [...level.platforms].sort((a, b) => a.y - b.y)) {
    if (p.type === 'moving') continue;
    if (p.id.startsWith('ground')) {
      if (factory) foundation(ctx, level, p);
      else earth(ctx, level, p);
    } else if (factory) steel(ctx, p);
    else if (p.id.startsWith('stone')) {
      ctx.fillStyle = ink;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fill(new Path2D('M0 4 L13 -1 L33 1 L52 0 L60 5 L53 24 L58 42 L55 320 H5 L2 48 L6 25 Z'));
      grass(ctx, seedRandom(124), 9, 4, 12);
      ctx.restore();
    } else trestle(ctx, p);
  }
  return ctx.canvas;
}

export function renderTerrain(ctx: Context, terrain: HTMLCanvasElement, level: LevelData) {
  ctx.drawImage(terrain, -360, -180, level.width + 720, 1220);
  for (const platform of level.platforms) {
    if (platform.type === 'moving') steel(ctx, platform);
    if (platform.type === 'crumbling') brokenSpan(ctx, platform);
  }
}
