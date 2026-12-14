import type { LevelData } from '../../../types/game';
import { createViaduct } from './Viaduct';
import { bank, bough, fern, layer, roots, seedRandom } from './Silhouettes';
import { glow } from './EffectsRenderer';

type Context = CanvasRenderingContext2D;
type View = { x: number; y: number; width: number; height: number };

function trunk(ctx: Context, x: number, width: number, lean: number, seed: number) {
  const random = seedRandom(seed);
  const centre = (y: number) => x + (600 - y) * lean + Math.sin(y / 64 + seed) * 3;
  const radius = (y: number) => width * (.39 + y * .0002 + Math.max(0, y - 494) ** 2 / 15700);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const side of [-1, 1]) {
    for (let i = -120; i <= 650; i += 4) {
      const y = side > 0 ? 530 - i : i;
      ctx.lineTo(centre(y) + side * (radius(y) + random() * 3), y);
    }
  }
  ctx.fill();
  for (let j = 0; j < 11; j++) {
    const y = random() * 462;
    const side = random() > .5 ? 1 : -1;
    const angle = side > 0 ? -.5 : Math.PI + .44;
    const size = (j % 3 ? .45 : 1.1) * (70 + random() * 156);
    const base = centre(y) + side * (radius(y) - 2);
    bough(ctx, random, base, y, size, angle + random() - .5, 3);
    if (j % 3 === 0) roots(ctx, random, base - side * 13, y - 10, 30 + random() * 95, 11);
  }
}

function woods(ctx: Context, width: number) {
  const random = seedRandom(153);
  // Distribute tree groups unevenly, leaving large pools of light between.
  for (const x of [135, 472, 542, 902, 1210, 1492, 1560, 2010, 2290, 2620, 2980, 3270, 3660]) {
    const tone = Math.floor(random() * 34 + 24);
    ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
    trunk(ctx, x, 25 + random() * 69, (random() - .54) * .54, x);
  }
  const slope = (x: number) => 580 - Math.sin(x * .013) * 26 + Math.sin(x * .041) * 6;
  ctx.fillStyle = '#333';
  bank(ctx, 769, 0, width, slope, 860, () => 36);
  for (let x = 0; x < width; x += 60 + random() * 90) {
    fern(ctx, random, x, slope(x) + 7, 42 + random() * 65);
    bough(ctx, random, x, slope(x) + 12, 95 + random() * 83, -2.35 + random() * 1.6, 3);
  }
}

function mill(ctx: Context, width: number) {
  ctx.strokeStyle = ctx.fillStyle = '#181818';
  const random = seedRandom(955);
  for (let x = 135; x < width; x += 483) {
    const y = 43 + random() * 81;
    ctx.fillRect(x, -150, 32, 1000);
    ctx.fillRect(x - 9, y - 42, 50, 138);
    ctx.fillRect(x, y, 484, 16);
    for (const side of [-1, 1]) {
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(x + 13, y + 124);
      ctx.lineTo(x + side * 122, y + 8);
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      ctx.lineWidth = .65 + random() ** 4 * 5;
      ctx.beginPath();
      ctx.moveTo(x, y + 22);
      ctx.quadraticCurveTo(x + 188, y + 90 + random() * 266, x + 488, y + 2);
      ctx.stroke();
    }
    ctx.fillRect(x + 44, -90, 7, 885);
    for (let i = 0; i < 9; i++) ctx.fillRect(x - 2, i * 96 + 28, 57, 6);
    ctx.fillRect(x, 568, 485, 12);
    ctx.fillRect(x, 512, 485, 3);
    for (let i = 0; i < 9; i++) ctx.fillRect(x + i * 54, 513, 3, 55);
  }
}

export function createScenery(theme: LevelData['theme'], worldWidth: number) {
  if (theme === 'viaduct') return { background: createViaduct(worldWidth), foreground() {} };
  const factory = theme === 'factory';
  const photo = new Image();
  photo.src = factory ? '/scenes/factory.jpg' : '/scenes/forest.jpg';
  const width = Math.ceil(worldWidth * .56) + 1370;
  const mid = layer(width, 970);
  mid.translate(0, 125);
  if (factory) mill(mid, width);
  else woods(mid, width);
  // Blur once to place the middle plane behind the playable silhouettes.
  const soft = layer(width, 970);
  soft.filter = 'blur(1.8px)';
  soft.drawImage(mid.canvas, 0, 0);
  const foreground = layer(Math.ceil(worldWidth * 1.2) + 1200, 215);
  const random = seedRandom(810);
  foreground.fillStyle = '#010101';
  if (!factory) {
    for (let i = 0; i < foreground.canvas.width; i += 78 + random() * 170) {
      fern(foreground, random, i, 196, 83 + random() * 109);
      if (random() > .42) bough(foreground, random, i, 200, random() * 109 + 69, -2.5, 3);
    }
  } else {
    for (let i = 0; i < foreground.canvas.width; i += 190) {
      foreground.fillRect(i, 65, 10, 160);
      foreground.fillRect(i, 81, 192, 6);
    }
  }
  const near = layer(foreground.canvas.width, 215);
  near.filter = 'blur(4px)';
  near.drawImage(foreground.canvas, 0, 0);

  return {
    background(ctx: Context, view: View, t: number) {
      const { width: w, height: h, x, y } = view;
      const imageW = Math.max(w + worldWidth * .21, h * 2.75);
      const imageH = Math.max(imageW / 2.75, h + 72);
      ctx.fillStyle = '#a7a7a7';
      ctx.fillRect(0, 0, w, h);
      if (photo.naturalWidth) {
        ctx.drawImage(photo, -(imageW - w) * Math.max(0, x + w / 2) / worldWidth,
          -Math.max(0, y + h / 2 - 214) * .21, imageW, imageH);
      }
      ctx.save();
      ctx.globalAlpha = .84;
      ctx.drawImage(soft.canvas, -x * .56 - 230, -125 - y * .76 - 52);
      ctx.restore();
      // Light catches the mist behind the footpath, keeping the figure legible.
      const haze = ctx.createLinearGradient(0, 298 - y, 0, 742 - y);
      haze.addColorStop(0, '#cccccc00');
      haze.addColorStop(.69, factory ? '#bcbcbca8' : '#c6c6c6ba');
      haze.addColorStop(1, '#101010');
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(0, 556 - y);
      if (!factory) glow(ctx, w * .33, -68, 276, .32);
      ctx.scale(1, .48);
      for (let i = 0; i < 4; i++) {
        glow(ctx, i * w / 3 + Math.sin(i + t * .19) * 108, Math.sin(t * .26 + i * 2) * 59, 230, .22);
      }
      ctx.restore();
    },
    foreground(ctx: Context, view: View) {
      ctx.drawImage(near.canvas, -view.x * 1.16 - 405, 609 - view.y);
    },
  };
}
