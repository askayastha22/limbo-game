import type { Platform } from '../../../types/game';
import { CRUMBLE_SECONDS } from '../../../game/constants';
import { glow } from './EffectsRenderer';
import { grass, layer, roots, seedRandom } from './Silhouettes';

type Context = CanvasRenderingContext2D;

// A long exposure of the flooded valley, built once in three depth planes.
function skyline(width: number) {
  const sky = layer(width, 950);
  const random = seedRandom(880);
  for (let row = 0; row < 3; row++) {
    sky.fillStyle = ['#9c9c9c', '#808080', '#616161'][row];
    for (let x = 0; x < width; x += 12 + random() * 24) {
      const y = 350 + row * 44 + Math.sin(x * .021 + row * 4) * 29 - random() * 48;
      const w = 31 + random() * 45;
      sky.fillRect(x, y, w, 700);
      sky.beginPath();
      sky.moveTo(x - 5, y);
      sky.lineTo(x + w * .43, y - random() * 30);
      sky.lineTo(x + w + 3, y + 2);
      sky.fill();
      if (random() < .4) {
        const h = 37 + random() ** 3 * 149;
        sky.fillRect(x + 5, y - h, 7, h + 2);
        sky.fillRect(x + 3, y - h, 11, 5);
        sky.fillRect(x + 7, y - h - 18, 1, 21);
      }
      sky.save();
      sky.fillStyle = '#eee';
      for (let i = 0; i < 6; i++) if (random() < .25) sky.fillRect(x + 4 + i * 7, y + 9, 2.5, 4);
      sky.restore();
    }
  }
  const soft = layer(width, 950);
  soft.filter = 'blur(3px)';
  soft.drawImage(sky.canvas, 0, 0);
  return soft.canvas;
}

function clockTower(ctx: Context, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillRect(-38, 0, 76, 480);
  ctx.fillRect(-45, -7, 90, 11);
  for (const s of [-1, 1]) {
    ctx.fillRect(s * 34 - 5, -65, 10, 71);
    ctx.fillRect(s * 36 - 2, -95, 3, 34);
    ctx.fillRect(s * 19 - 3, -64, 6, 71);
    ctx.fillRect(s * 38 - 5, 75, 10, 360);
  }
  ctx.fillRect(-46, -68, 92, 9);
  ctx.fillRect(-41, 69, 82, 5);
  ctx.fill(new Path2D('M-45 -67 Q-18 -82 0 -170 Q18 -82 45 -67 Z'));
  ctx.fillRect(-1, -205, 2, 60);
  ctx.fillStyle = '#ddd';
  ctx.beginPath();
  ctx.arc(0, 34, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, 34);
  ctx.fillStyle = '#272727';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.fillRect(-1, -22, 2, 4);
  }
  ctx.rotate(-.9);
  ctx.fillRect(-1.3, -13, 2.6, 16);
  ctx.rotate(1.31);
  ctx.fillRect(-1, -18, 2, 20);
  glow(ctx, 0, 0, 60, .31);
  ctx.restore();
}

function aqueduct(width: number) {
  const stone = layer(width, 960);
  const rng = seedRandom(7329);
  stone.strokeStyle = stone.fillStyle = '#303030';
  for (let x = 5; x < width; x += 368) {
    const y = 345 + Math.sin(x * .004) * 33;
    const next = 345 + Math.sin((x + 368) * .004) * 33;
    const tower = x === 373 || x === 2213 || x === 3685;
    if (tower) clockTower(stone, x + 3, y - 159, 1.06);
    stone.fillRect(x - 29, y, 58, 580);
    stone.fillRect(x - 36, y - 6, 72, 29);
    stone.fillRect(x - 34, y + 166, 68, 11);
    stone.beginPath();
    stone.moveTo(x, y);
    stone.lineTo(x + 368, next);
    stone.lineTo(x + 340, next + 187);
    stone.bezierCurveTo(x + 320, next - 5, x + 48, y - 5, x + 28, y + 187);
    stone.closePath();
    stone.fill();
    stone.lineWidth = 3;
    stone.beginPath();
    stone.moveTo(x, y - 26);
    stone.lineTo(x + 368, next - 26);
    stone.stroke();
    for (let i = 0; i < 19; i++) {
      stone.fillRect(x + i * 368 / 19, y + (next - y) * i / 19 - 26, 2.5, 30);
    }
    for (let i = 0; i < 3; i++) {
      stone.fillRect(x - 4, y - 93, 8, 96);
      stone.fillRect(x - 18, y - 87 + 10 * i, 36, 3);
      stone.lineWidth = .8 + rng() * 1.5;
      stone.beginPath();
      stone.moveTo(x, y - 86 + i * 10);
      stone.quadraticCurveTo(x + 177, y + rng() * 80 + i * 12, x + 368, next - 86 + i * 10);
      stone.stroke();
    }
    for (let j = 0; j < 4; j++) roots(stone, rng, x + rng() * 220 + 71, y + 43, rng() * 85 + 28, 12);
    stone.lineWidth = 1.5;
    stone.save();
    stone.fillStyle = '#ddd';
    stone.fillRect(x - 3, y - 98, 6, 7);
    glow(stone, x, y - 96, 25, .7);
    stone.restore();
  }
  const soft = layer(width, 960);
  soft.filter = 'blur(1.25px)';
  soft.drawImage(stone.canvas, 0, 0);
  return soft.canvas;
}

export function createViaduct(worldWidth: number) {
  const town = skyline(Math.ceil(worldWidth * .19) + 1450);
  const bridge = aqueduct(Math.ceil(worldWidth * .55) + 1500);
  const veil = layer(1960, 820);
  const rng = seedRandom(13);
  for (let i = 0; i < 850; i++) {
    veil.save();
    veil.translate(rng() * 1960, rng() * 820);
    veil.scale(1, .05 + rng() * .17);
    const radius = rng() * 230 + 50;
    const shadow = veil.createRadialGradient(0, 0, 0, 0, 0, radius);
    shadow.addColorStop(0, i % 3 ? '#12121214' : '#ffffff32');
    shadow.addColorStop(1, '#8880');
    veil.fillStyle = shadow;
    veil.fillRect(-radius, -radius, radius * 2, radius * 2);
    veil.restore();
  }
  return function background(ctx: Context, view: { width: number; height: number; x: number; y: number }, time: number) {
    const { width: w, height: h, x, y } = view;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#393939');
    sky.addColorStop(.43, '#d2d2d2');
    sky.addColorStop(1, '#646464');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const moon = w * (.69 - .42 * x / worldWidth);
    const altitude = h * .23 + 14 - y * .09;
    glow(ctx, moon, altitude, 304, .63);
    glow(ctx, moon, altitude, 119, .68);
    ctx.fillStyle = '#fafafa';
    ctx.beginPath();
    ctx.arc(moon, altitude, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(veil.canvas, -x * .09 - 106 - 42 * Math.sin(.026 * time), 0);
    ctx.save();
    ctx.globalAlpha = .77;
    ctx.drawImage(town, -120 - x * .19, -69 - y * .29);
    ctx.globalAlpha = .92;
    ctx.drawImage(bridge, -121 - x * .55, 18 - y * .55);
    ctx.restore();
    const fog = ctx.createLinearGradient(0, 86 - y * .32, 0, 695 - y * .76);
    fog.addColorStop(0, '#c7c7c700');
    fog.addColorStop(.48, '#cacaca75');
    fog.addColorStop(.8, '#dededed0');
    fog.addColorStop(1, '#484848');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.scale(1, .36);
    for (let i = 0; i < 6; i++) {
      glow(ctx, i * w / 5 + 73 * Math.sin(i + time * .22), (435 - y * .62 + Math.cos(i * 2 + time * .27) * 94) / .36, 235, .26);
    }
    ctx.restore();
  };
}

export function stonePier(ctx: Context, platform: Platform, width: number) {
  const { x, y, width: w } = platform;
  if (platform.id === 'stop') {
    ctx.fillStyle = '#181818';
    ctx.fillRect(x, y, w, 16);
    ctx.fillStyle = '#888';
    ctx.fillRect(x + 4, y + 3, w - 8, 2);
    return;
  }
  const start = x === 0 ? -360 : x;
  const end = x + w === width ? width + 360 : x + w;
  const rng = seedRandom(x);
  ctx.save();
  ctx.fillStyle = '#060606';
  ctx.fillRect(start, y, end - start, 960 - y);
  ctx.fillRect(start - 4, y + 4, end - start + 8, 8);
  ctx.fillRect(start - 3, y + 26, end - start + 6, 5);
  ctx.fillStyle = '#212121';
  ctx.fillRect(start, y + 3, end - start, 1);
  ctx.fillRect(start, y + 13, end - start, 1);
  for (let row = 0; row < 8; row++) {
    for (let u = start + 2 + (row % 2) * 17; u < end - 18; u += 38) {
      ctx.fillStyle = `rgba(95,95,95,${rng() * .13})`;
      ctx.fillRect(u, y + 33 + row * 17, Math.min(36, end - u), 15);
    }
  }
  ctx.fillStyle = '#0b0b0b';
  for (const edge of [start + 6, end - 6]) {
    ctx.fillRect(edge - 20, y + 8, 40, 5);
    ctx.fillRect(edge - 13, y + 16, 26, 7);
    ctx.fillRect(edge - 9, y + 20, 18, 180);
    roots(ctx, rng, edge, y + 10, 72, 16);
    grass(ctx, rng, edge, y + 1, 15);
    ctx.fillRect(edge - 11, y + 37, 22, 3);
    ctx.fillRect(edge - 11, y + 92, 22, 3);
  }
  ctx.restore();
}

// Four jagged pieces fit together. Once support is lost they tumble separately.
export function brokenSpan(ctx: Context, platform: Platform) {
  const { x, y, width, crumbleAge: age } = platform;
  const fall = Math.max(0, (age ?? 0) - CRUMBLE_SECONDS);
  if (fall > 1.1) return;
  const stress = Math.min(1, (age ?? 0) / CRUMBLE_SECONDS);
  const w = width / 4;
  ctx.save();
  ctx.translate(x, y);
  // The cables recoil after the stone deck gives way.
  ctx.strokeStyle = '#242424';
  for (const side of [-1, 1]) {
    const edge = width / 2 + side * (width / 2 - 8);
    const end = -Math.min(760, fall * 790);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(edge + side * 46, -800);
    ctx.lineTo(edge, end + 5);
    ctx.stroke();
    ctx.fillStyle = '#101010';
    ctx.fillRect(edge - 3, end - 6, 6, 11);
    for (let j = 1; j < 9; j++) {
      ctx.fillRect(edge - 2 + side * 4.6 * j, end - (800 + end) * j / 10, 4, 6);
    }
  }
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate((i + .5) * w + (i - 1.5) * fall * 28,
      Math.sin((age ?? 0) * 56 + i) * stress * 2 + (670 + i * 83) * fall ** 2);
    ctx.rotate(fall * (i % 2 ? 2.5 : -3.1));
    ctx.fillStyle = '#080808';
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(w / 2 - 1, 0);
    ctx.lineTo(w / 2 - 5, 8);
    ctx.lineTo(w / 2 + 1, 13);
    ctx.lineTo(w / 2 - 3, 22);
    ctx.lineTo(1, 26 + i % 3 * 3);
    ctx.lineTo(-w / 2 - 2, 20);
    ctx.lineTo(-w / 2 + 2, 12);
    ctx.lineTo(-w / 2 - 4, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#404040';
    ctx.fillRect(-w / 2 + 1, 4, w - 5, 1.5);
    ctx.fillStyle = `rgba(255,255,255,${.4 + stress * .57})`;
    ctx.fillRect(-3, 12, 6, 2);
    ctx.restore();
  }
  if (age !== undefined) {
    ctx.fillStyle = '#111';
    for (let n = 0; n < 26; n++) {
      const t = age - (n % 12) * .057;
      if (t < 0 || t > .7) continue;
      const dx = (n * 37) % width + Math.cos(n) * t * 45;
      ctx.fillRect(dx, 22 + 660 * t * t, 1.5 + n % 4, 1 + n % 3);
    }
  }
  ctx.restore();
}

export function viaductDetails(ctx: Context) {
  ctx.fillStyle = '#121212';
  ctx.fillRect(-87, -180, 89, 760);
  ctx.fillRect(-27, 163, 220, 18);
  ctx.fill(new Path2D('M0 181 H143 Q41 194 0 343Z'));
  ctx.fillRect(2790, -180, 10, 315);
  ctx.fillRect(2774, 122, 42, 11);
  const rng = seedRandom(16);
  roots(ctx, rng, 85, 178, 165, 24);
  for (const x of [24, 35, 83, 212]) grass(ctx, rng, x, 571, 31);
  // The wire joins the crate plate to the first steel sockets.
  ctx.strokeStyle = '#565656';
  ctx.lineWidth = 1.6;
  ctx.stroke(new Path2D('M2004 572 V592 H2145 V572'));
}
