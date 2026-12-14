import type { Pool } from '../../../game/water';

type Context = CanvasRenderingContext2D;
const depth = 56;
let mirror: Context | undefined;

// Copy only the strip above a visible pool, once. Drawing through the surface
// mask keeps the reflected scene, spray and submerged player at one waterline.
function reflection(ctx: Context, pool: Pool, time: number) {
  const { x, y, width } = pool;
  const pad = 10;
  const length = width + 2 * pad;
  if (!mirror) mirror = document.createElement('canvas').getContext('2d')!;
  if (mirror.canvas.width < length || mirror.canvas.height !== depth * 2) {
    mirror.canvas.width = length;
    mirror.canvas.height = depth * 2;
  }
  const m = ctx.getTransform();
  mirror.clearRect(0, 0, length, depth * 2);
  mirror.drawImage(ctx.canvas, (x - pad) * m.a + m.e, (y - depth * 2) * m.d + m.f,
    length * m.a, depth * 2 * m.d, 0, 0, length, depth * 2);
  for (let d = 0; d < depth; d += 2) {
    const phase = time * 2.8 + d * .57 + x;
    const shift = Math.sin(phase) * (1 + d * .055) + Math.sin(d * 4 - time * 2);
    ctx.globalAlpha = .38 * (1 - d / depth) ** 2;
    ctx.drawImage(mirror.canvas, pad + shift, (depth - d) * 2 - 4, width, 4,
      x, y + d, width, 2.2);
  }
}

export function renderWater(ctx: Context, pool: Pool, time: number) {
  const { x, y, width, heightField: z } = pool;
  const dx = width / (z.length - 1);
  const surface = new Path2D();
  surface.moveTo(x, y + z[0]);
  for (let i = 1; i < z.length - 1; i++) {
    surface.quadraticCurveTo(x + i * dx, y + z[i], x + (i + .5) * dx, y + (z[i] + z[i + 1]) / 2);
  }
  surface.lineTo(x + width, y + z[z.length - 1]);

  const body = new Path2D(surface);
  body.lineTo(x + width, y + 420);
  body.lineTo(x, y + 420);
  body.closePath();
  ctx.save();
  ctx.clip(body);
  const tint = ctx.createLinearGradient(x, y - 15, x, y + 86);
  tint.addColorStop(0, 'rgba(43,43,43,.73)');
  tint.addColorStop(.22, 'rgba(21,21,21,.87)');
  tint.addColorStop(.6, 'rgba(10,10,10,.97)');
  tint.addColorStop(1, '#050505');
  ctx.fillStyle = tint;
  ctx.fill(body);
  reflection(ctx, pool, time);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(235,235,235,.46)';
  ctx.lineWidth = 1.35;
  ctx.stroke(surface);
  ctx.lineCap = 'round';
  // Break the edge light into glints on the faces of the waves.
  for (let i = 1; i < z.length; i++) {
    const slope = (z[i] - z[i - 1]) / dx;
    if (slope < .025) continue;
    ctx.globalAlpha = Math.min(.8, .15 + slope * 2);
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(x + (i - 1) * dx, y + z[i - 1]);
    ctx.lineTo(x + i * dx, y + z[i]);
    ctx.stroke();
  }

  for (const p of pool.particles) {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.beginPath();
    if (p.type === 'bubble') {
      ctx.strokeStyle = 'rgba(210,210,210,.45)';
      ctx.lineWidth = .75;
      ctx.arc(p.x, p.y, p.size, 0, 2 * Math.PI);
      ctx.stroke();
    } else {
      const spray = p.type === 'drop';
      ctx.fillStyle = spray ? 'rgba(235,235,235,.86)' : 'rgba(216,216,216,.64)';
      const scale = p.size * Math.sqrt(p.life);
      const stretch = spray ? .28 * Math.hypot(p.vx, p.vy) : scale;
      ctx.ellipse(p.x, p.y, scale + stretch, scale * .62, spray ? Math.atan2(p.vy, p.vx) : 0, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  ctx.restore();
}
