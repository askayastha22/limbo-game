import { exposedSpike } from '../../../game/spikes';
import type { SpikeBed } from '../../../types/game';
import { glow } from './EffectsRenderer';

type Context = CanvasRenderingContext2D;
const ink = '#060606';

function triangle(ctx: Context, color: string, x: number, y: number, x1: number, y1: number, x2: number, y2: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.fill();
}

function sockets(ctx: Context, bed: SpikeBed, floor: number) {
  ctx.fillStyle = ink;
  ctx.fillRect(bed.x, floor - 2, bed.width, 12);
  ctx.fillStyle = '#393939';
  ctx.fillRect(bed.x, floor + 8, bed.width, .8);
  for (const { x, halfWidth, pressedAt } of bed.points) {
    ctx.fillStyle = '#242424';
    ctx.fillRect(x - halfWidth, floor, halfWidth * 2, 5);
    ctx.fillStyle = '#030303';
    ctx.fillRect(x - halfWidth + 1, floor, halfWidth * 2 - 2, 4);
    ctx.fillStyle = pressedAt === undefined ? '#858585' : '#353535';
    ctx.fillRect(x - halfWidth, floor - 1.5, halfWidth * 2, 1);
    ctx.fillRect(x - 1, floor + 4, 2, 1.6);
  }
  if (!bed.cycling) return;
  const armed = bed.isActive && bed.points.some(p => p.pressedAt === undefined);
  const pulse = armed && bed.warning > 0 ? Math.sin(bed.warning * 2 * Math.PI) ** 2 : 0;
  for (const x of [bed.x + 5, bed.x + bed.width - 5]) {
    ctx.fillStyle = ink;
    ctx.fillRect(x - 5, floor - 7, 10, 13);
    ctx.fillStyle = '#646464';
    ctx.fillRect(x - 4, floor - 7, 8, .8);
    ctx.fillStyle = armed ? '#939393' : '#323232';
    ctx.fillRect(x - 2, floor - 4, 4, 2);
    if (pulse > 0) {
      glow(ctx, x, floor - 3, 23, pulse * .59);
      glow(ctx, x, floor - 3, 8, pulse);
    }
  }
}

function chips(ctx: Context, x: number, y: number, age: number, steel: boolean) {
  if (age >= .36) return;
  ctx.save();
  ctx.globalAlpha *= 1 - (age / .36) ** 2;
  for (let i = 0; i < 6; i++) {
    const vx = Math.sin(x + i * 17) * 84;
    const vy = 66 + 13 * i;
    const dx = x + vx * age;
    const dy = y - 6 - vy * age + 380 * age ** 2;
    if (dy > y) continue;
    triangle(ctx, steel ? '#fafafa' : ink, dx - 1, dy, dx + 1, dy + .5, dx + vx * .052, dy - 4 + age * 20);
  }
  ctx.restore();
}

export function renderSpikes(ctx: Context, bed: SpikeBed, elapsed: number) {
  const floor = bed.y + bed.height;
  const steel = bed.material === 'steel';
  ctx.save();
  for (const [i, point] of bed.points.entries()) {
    const tip = exposedSpike(bed, point);
    if (tip) {
      const { left, right, x, y } = tip;
      const center = point.x;
      const height = floor - y;
      triangle(ctx, ink, left, floor, x, y, right, floor);
      if (steel) {
        // A narrow polished bevel catches the light in sequence.
        const shine = Math.max(0, Math.cos(elapsed * 2.1 - i * .35 - bed.x)) ** 16;
        triangle(ctx, '#393939', left, floor, x, y, center - bed.lift, floor);
        triangle(ctx, `rgba(255,255,255,${.36 + .6 * shine})`, x, y,
          x + (left - x) * .74, y + height * .74, x + (left - x) * .46, y + height * .74);
        if (shine > .15 && height > 12) glow(ctx, x - 1, y + 5, 5, shine * .36);
      } else {
        // Splintered bark, hooked shoots and a low tangle of roots.
        const side = i % 2 ? -1 : 1;
        triangle(ctx, '#333', left, floor, x, y, center - 1, floor);
        triangle(ctx, '#888', x, y, (x + left) / 2, y + height / 2, (x + left) / 2 + 1, y + height / 2);
        triangle(ctx, ink, center, floor - 5, center + side * 7, floor - height * .59, center + side * 4, floor - 4);
        triangle(ctx, ink, center - 9, floor, center + 5, floor - 8, center + 2, floor);
      }
    } else if (!steel) {
      triangle(ctx, ink, point.x - 6, floor, point.x - 3, floor - 5, point.x + 6, floor);
      triangle(ctx, '#555', point.x - 3, floor - 5, point.x + 3, floor - 3, point.x + 2, floor - 2);
    }
    if (point.pressedAt !== undefined) chips(ctx, point.x, floor, elapsed - point.pressedAt, steel);
  }
  if (steel) sockets(ctx, bed, floor);
  ctx.restore();
}
