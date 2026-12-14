import type { Hazard, Rectangle, Vector2D } from '../types/game';
import { clamp } from '../utils/collision';
import { GAME_CONFIG } from './constants';

interface Particle {
  type: 'drop' | 'foam' | 'bubble';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
}

export interface Pool extends Rectangle {
  id: string;
  heightField: Float32Array;
  velocity: Float32Array;
  particles: Particle[];
  seed: number;
}

export function createPool({ id, x, y, width, height }: Hazard): Pool {
  const count = Math.ceil(width / 4) + 1;
  return {
    id, x, y, width, height, particles: [], seed: x + 1,
    heightField: new Float32Array(count), velocity: new Float32Array(count),
  };
}

// Keep spray reproducible when React replays the same simulation step.
function random(pool: Pool) {
  pool.seed = (Math.imul(pool.seed, 1664525) + 1013904223) >>> 0;
  return pool.seed / 4294967296;
}

export function surfaceAt(pool: Pool, x: number) {
  const z = pool.heightField;
  const u = clamp((x - pool.x) / pool.width, 0, 1) * (z.length - 1);
  const i = Math.min(Math.floor(u), z.length - 2);
  return pool.y + z[i] + (z[i + 1] - z[i]) * (u - i);
}

export function waterContact(pools: Pool[], body: Rectangle) {
  const x = body.x + body.width / 2;
  return pools.find(pool => x >= pool.x && x <= pool.x + pool.width
    && body.y + body.height >= surfaceAt(pool, x));
}

// Push a trough down and lift its shoulders by the same volume. The solver
// propagates these disturbances rather than drawing rings on a flat surface.
function disturb(pool: Pool, x: number, force: number, radius: number) {
  const v = pool.velocity;
  const center = Math.round((x - pool.x) / pool.width * (v.length - 1));
  for (let i = 0; i < radius; i++) {
    const push = force * (1 - i / radius);
    for (const side of [-1, 1]) {
      v[clamp(center + side * i, 0, v.length - 1)] += push * .5;
      v[clamp(center + side * (i + radius), 0, v.length - 1)] -= push * .5;
    }
  }
}

function splash(pool: Pool, x: number, speed: Vector2D) {
  const power = clamp(Math.hypot(speed.y, speed.x * .45) / GAME_CONFIG.maxFallSpeed, .12, 1);
  disturb(pool, x, 5.6 * power, 3);
  for (let i = 0; i < 8 + power * 42; i++) {
    const side = i % 2 ? -1 : 1;
    const px = clamp(x + side * (3 + random(pool) * 10), pool.x, pool.x + pool.width);
    const bubble = i % 5 === 0;
    const foam = i % 5 === 1;
    const lateral = side * (.45 + random(pool) * 2.8) * power + speed.x * .32;
    pool.particles.push({
      type: bubble ? 'bubble' : foam ? 'foam' : 'drop',
      x: px, y: surfaceAt(pool, px) + (bubble ? 8 + random(pool) * 26 : -1),
      vx: lateral * (bubble ? .25 : 1),
      vy: bubble ? -.3 : -(2 + random(pool) * 6) * Math.sqrt(power),
      size: .65 + random(pool) * (foam ? 2.6 : 1.45), life: 1,
    });
  }
}

function moveParticle(pool: Pool, p: Particle) {
  p.x += p.vx;
  if (p.x < pool.x || p.x > pool.x + pool.width) return false;
  const surface = surfaceAt(pool, p.x);
  if (p.type === 'bubble') {
    p.vy = Math.max(-1.05, p.vy - .032);
    p.vx *= .94;
    p.y += p.vy;
    if (p.y < surface) {
      disturb(pool, p.x, -.19, 1);
      return false;
    }
  } else if (p.type === 'drop') {
    p.vy += GAME_CONFIG.gravity;
    p.y += p.vy;
    if (p.vy > 0 && p.y >= surface) {
      disturb(pool, p.x, p.vy * .085, 1);
      return false;
    }
  } else {
    p.vx *= .96;
    p.y = surface;
  }
  p.life -= .019;
  return p.life > 0;
}

// One tick of a damped wave equation on a 4-unit grid. Both columns of
// state are copied so no physics update can alter a prior frame.
export function stepWater(prev: Pool, time: number, rain: number): Pool {
  const pool: Pool = {
    ...prev, heightField: prev.heightField.slice(), velocity: prev.velocity.slice(), particles: [],
  };
  const z = prev.heightField;
  for (let i = 0; i < z.length; i++) {
    const x = pool.x + i * pool.width / (z.length - 1);
    const swell = 1.3 * Math.sin(1.7 * time + x * .046) + .75 * Math.sin(2.7 * time - x * .085);
    const curvature = (z[i - 1] ?? z[i]) + (z[i + 1] ?? z[i]) - 2 * z[i];
    const drag = i === 0 || i === z.length - 1 ? .76 : .948;
    pool.velocity[i] = drag * (prev.velocity[i] + curvature * .43 + (swell - z[i]) * .018);
    pool.heightField[i] = z[i] + pool.velocity[i];
  }

  for (const old of prev.particles) {
    const p = { ...old };
    if (moveParticle(pool, p)) pool.particles.push(p);
  }
  if (rain > 0 && random(pool) < rain * pool.width / 450) {
    const x = pool.x + random(pool) * pool.width;
    disturb(pool, x, .55 + random(pool) * .64, 1);
    pool.particles.push({ type: 'drop', x, y: surfaceAt(pool, x) - 1,
      vx: random(pool) - .5, vy: -1 - random(pool), size: .8, life: .85 });
  }
  return pool;
}

// Only disturb the fresh simulation frame. Immersed objects leave a small
// wake while moving and displace water once on first entry.
export function enterWater(pools: Pool[], body: Rectangle, velocity: Vector2D, wasWet = false) {
  const pool = waterContact(pools, body);
  if (!pool) return false;
  const x = body.x + body.width / 2;
  if (!wasWet) splash(pool, x, velocity);
  else if (Math.abs(velocity.x) > .15) disturb(pool, x, .095 * Math.abs(velocity.x), 2);
  return true;
}
