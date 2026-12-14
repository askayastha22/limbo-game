type Context = CanvasRenderingContext2D;
type Random = () => number;

// Keep the outline of every tuft and twig stable as the camera moves.
export function seedRandom(seed: number): Random {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

export function layer(width: number, height: number, scale = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  return ctx;
}

export function grass(ctx: Context, random: Random, x: number, y: number, size: number, blades = 16) {
  ctx.beginPath();
  for (let i = 0; i < blades; i++) {
    const base = x + (random() - .5) * size;
    const h = (.12 + random() ** 2) * size;
    const lean = (random() - .55) * h * 1.65;
    const width = size * (.013 + random() * .04);
    ctx.moveTo(base - width, y + 2);
    ctx.quadraticCurveTo(base + lean * .15, y - h * .65, base + lean, y - h);
    ctx.quadraticCurveTo(base + lean * .23 + width, y - h * .63, base + width, y + 2);
  }
  ctx.fill();
}

export function fern(ctx: Context, random: Random, x: number, y: number, h: number) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = -3; i <= 3; i++) {
    ctx.save();
    ctx.rotate(i * .35 + random() * .24);
    const length = h * (.54 + random() * .55);
    const flex = i * .067 * length;
    ctx.lineWidth = length * .016;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(0, -length / 1.6, flex, -length);
    ctx.stroke();
    ctx.beginPath();
    for (let j = 2; j < 18; j++) {
      const t = j / 18;
      const u = flex * t * t;
      const v = -length * (1.25 * t - .25 * t * t);
      for (const side of [-1, 1]) {
        const w = side * (.09 + random() * .05) * length * (1 - t ** 1.7);
        ctx.moveTo(u, v);
        ctx.quadraticCurveTo(u + w * .6, v, u + w + flex * t * .09, v - length * .067);
        ctx.quadraticCurveTo(u + w * .33, v - length * .04, u, v - length * .018);
      }
    }
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function roots(ctx: Context, random: Random, x: number, y: number, length: number, count: number) {
  ctx.strokeStyle = ctx.fillStyle;
  for (let i = 0; i < count; i++) {
    let u = x + (random() - .5) * length * .55;
    const h = length * (.24 + .78 * random());
    ctx.lineWidth = .45 + random() ** 3 * 2.2;
    ctx.beginPath();
    ctx.moveTo(u, y);
    for (let j = 0; j < h; j += 4) {
      u += (random() - .56) * 3;
      ctx.lineTo(u, y + j);
      if (random() < .14) {
        ctx.lineTo(u + (random() - .55) * 10, y + j + random() * 8);
        ctx.moveTo(u, y + j);
      }
    }
    ctx.stroke();
  }
}

export function bough(ctx: Context, random: Random, x: number, y: number, length: number, angle: number, depth: number) {
  let heading = angle;
  for (let i = 0; i < 7; i++) {
    const nextX = x + Math.cos(heading) * length / 7;
    const nextY = y + Math.sin(heading) * length / 7;
    ctx.lineWidth = Math.max(.45, length * (7 - i) * .005);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nextX, nextY);
    ctx.stroke();
    x = nextX;
    y = nextY;
    heading += (random() - .53) * .65;
    if (depth && i > 0 && i % 2 === 0) {
      bough(ctx, random, x, y, length * (.28 + random() * .33), heading + (random() < .5 ? -1 : 1) * (.3 + random() * .7), depth - 1);
    }
  }
}

// The soil and vegetation share the same height function, including on slopes.
export function bank(ctx: Context, seed: number, start: number, end: number, surface: (x: number) => number,
  bottom: number | null, growth: (x: number) => number) {
  const random = seedRandom(seed);
  ctx.beginPath();
  ctx.moveTo(start, bottom ?? surface(start) + 8);
  for (let x = start; x < end; x += 1.4) {
    ctx.lineTo(x, surface(x) + 3 * (random() - .5));
  }
  ctx.lineTo(end, surface(end));
  if (bottom === null) {
    for (let x = end; x >= start; x -= 2) ctx.lineTo(x, surface(x) + 8);
  } else ctx.lineTo(end, bottom);
  ctx.fill();
  for (let x = start + 2; x < end - 2; x += 1 + random() * 4) {
    const y = surface(x);
    const size = growth(x) * (.2 + .86 * random() ** 2);
    grass(ctx, random, x, y + 1, size, 9);
    if (random() < .24) {
      ctx.beginPath();
      ctx.ellipse(x, y, 1 + random() * 5, 1 + random() * 2, random() - .5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (size > 16 && random() < .18) fern(ctx, random, x, y, size * 1.7);
  }
}
