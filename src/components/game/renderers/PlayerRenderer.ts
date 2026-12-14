// Local coordinates are measured up from the soles, in a 50-unit silhouette.
import type { Player, Vector2D } from '../../../types/game';
import { GAME_CONFIG } from '../../../game/constants';

type Context = CanvasRenderingContext2D;
const ink = '#030303';

function line(ctx: Context, x: number, y: number, endX: number, endY: number, width: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.lineWidth = width;
  ctx.stroke();
}

// Work backwards from the planted boot to the knee. The thigh and shin
// stay the same length through the contact and recovery parts of a stride.
function leg(ctx: Context, hip: number, x: number, y: number, tilt: number) {
  const dx = x;
  const dy = y - hip;
  const length = Math.hypot(dx, dy);
  const bend = Math.sqrt(Math.max(0, 9 ** 2 - (length / 2) ** 2));
  const kneeX = dx / 2 + bend * dy / length;
  const kneeY = hip + dy / 2 - bend * dx / length;
  line(ctx, 0, hip, kneeX, kneeY, 4.8);
  line(ctx, kneeX, kneeY, x, y, 3.1);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fill(new Path2D('M-1.8 -2 L1.7 -2 Q2.1 -.5 4 0 Q5.4 .3 5 1.9 L-1.8 2 Z'));
  ctx.restore();
}

function arm(ctx: Context, shoulder: number, elbow: Vector2D, wrist: Vector2D) {
  line(ctx, shoulder, -29, elbow.x, elbow.y, 3.9);
  line(ctx, elbow.x, elbow.y, wrist.x, wrist.y, 2.7);
  line(ctx, wrist.x, wrist.y, wrist.x + .3, wrist.y + 1.1, 3.2);
}

const coat = new Path2D('M-2.5 -34 L2.4 -34 L2.5 -32 Q6 -31 4.4 -25 L4.8 -20 L6 -16 L2 -16.6 L1 -16 L-6.7 -16.5 L-5 -23 Q-6 -30 -2.6 -31 Z');
const hair = new Path2D(`
  M-2 -32 Q-7 -33 -7.5 -37 L-10 -36 L-8 -40 L-10.5 -40.5 L-8.8 -42.5
  L-12 -44 Q-8 -44 -6 -46 L-8 -48 Q-5 -47 -3.5 -48 L-4.4 -50.5
  Q-2 -49 1 -49.5 L.1 -51 Q3 -50 4.5 -48.6 Q8.2 -48 9.6 -44.6
  L7.7 -45 Q10.2 -42.5 9.4 -39 L8.4 -39.9 L8.1 -37.4
  Q6.8 -32.5 4.6 -32.3 L2 -32.6 L1.3 -31.6 Z`);

function head(ctx: Context, t: number, angle: number, dead: boolean) {
  ctx.save();
  ctx.translate(0, -32);
  ctx.rotate(angle);
  ctx.translate(0, 32);
  ctx.fill(hair);
  if (!dead) {
    const blink = Math.abs(t % 5.3 - 4.8);
    const open = Math.min(1, blink * 14);
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 5;
    ctx.fillStyle = '#fff';
    for (const x of [.8, 6.1]) {
      ctx.beginPath();
      ctx.ellipse(x, -39.7, x > 5 ? 1.04 : 1.27, 1.42 * open, .1, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  ctx.restore();
}

function scarf(ctx: Context, t: number, speed: number, vertical: number) {
  const length = 21 + speed * 5;
  const end = -29 - speed * 5 - vertical * 6 + Math.sin(t * 3) * 1.9;
  const wave = Math.cos(t * 3.1) * 2;
  ctx.beginPath();
  ctx.moveTo(-2, -32);
  ctx.bezierCurveTo(-9, -33 + wave, -14, end + 4, -length, end);
  ctx.lineTo(-length + 2, end + 2);
  ctx.lineTo(-length, end + 3);
  ctx.bezierCurveTo(-14, end + 6, -9, -29 + wave, -2, -28);
  ctx.fill();
  line(ctx, -4.8, -31, 3, -31.5, 3.4);
}

// The same rig appears in the clearing and in both chapters.
export function drawTraveller(ctx: Context, t: number, player?: Player) {
  const state = player?.animationState ?? 'idle';
  const moving = state === 'walking' || state === 'running' || state === 'pushing';
  const speed = Math.min(1, Math.abs(player?.velocity.x ?? 0) / GAME_CONFIG.playerSpeed);
  const phase = player?.stride ?? 0;
  const swing = Math.sin(phase);
  const lift = Math.cos(phase);
  const airborne = state === 'jumping' || state === 'falling';
  const pushing = state === 'pushing';
  const hanging = state === 'swinging';
  const collapse = Math.min(1, (player?.deathTime ?? 0) * 2.3);
  // Unfold the leading leg through the apex and let the scarf trail the fall.
  const vertical = airborne ? player!.velocity.y / GAME_CONFIG.maxFallSpeed : 0;
  const extension = Math.min(1, Math.max(0, .45 + vertical * .8));
  // Boots stay planted as the knees absorb a landing and straighten again.
  const age = (player?.landingTime ?? 1) / .062;
  const impact = (player?.landingSpeed ?? 0) / GAME_CONFIG.maxFallSpeed;
  const land = player?.isGrounded ? impact * age * Math.exp(1 - age) : 0;
  const bounce = moving ? speed * (1.5 * swing ** 2 - .8) : 0;
  const hip = -19.4 + bounce + 4.5 * land + 5 * collapse;

  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = ink;
  ctx.lineCap = ctx.lineJoin = 'round';
  if (collapse) {
    ctx.translate(10 * collapse, -7 * collapse);
    ctx.rotate(-Math.PI / 2 * collapse ** 1.4);
  }
  for (const side of [-1, 1]) {
    const recovery = Math.max(0, lift * side);
    if (airborne) {
      if (side > 0) leg(ctx, hip, 7 - 2 * extension, -11 + 9 * extension, .55 - .6 * extension);
      else leg(ctx, hip, -11 + 4 * extension, -5 - 6 * Math.sin(extension * Math.PI), .95 - .6 * extension);
    } else if (hanging) {
      leg(ctx, hip, side * 4 - 4, -2 - (side + 1) * 2, .55);
    } else if (moving && !pushing) {
      leg(ctx, hip, side * swing * (5 + speed * 6) - recovery * 4, -2 - recovery * (4 + speed * 6), recovery * .9);
    } else {
      leg(ctx, hip, side * (pushing ? 7 : 3.9) - 1, -2, 0);
    }
  }

  ctx.translate(0, hip);
  const lean = airborne ? .11 * speed - .1 * vertical : speed * .22 + .025 * Math.sin(t * 1.7);
  ctx.rotate(pushing ? .42 : hanging ? 0 : lean + .15 * land);
  ctx.translate(0, 19.4 + Math.sin(t * 2.3) * .32);
  for (const side of [-1, 1]) {
    if (hanging) {
      arm(ctx, side * 3, { x: side * 7, y: -36 }, { x: 1, y: -45 });
    } else if (pushing) {
      arm(ctx, 2, { x: 7, y: -32 }, { x: 11, y: -31 + side * 2 });
    } else if (airborne) {
      arm(ctx, side * 3, { x: side * 10, y: -26 - 3 * extension },
        { x: side * 15, y: -26 - side * 4 - 7 * extension });
    } else {
      const reach = -side * swing * speed;
      arm(ctx, side * 3, { x: side * 5 + reach * 6 - 2 * speed, y: -23 - Math.abs(reach) * 2 },
        { x: side * 6 + reach * 10 + speed, y: -17 - Math.abs(reach) * 6 - reach * 3 });
    }
  }
  ctx.fill(coat);
  scarf(ctx, t, speed, vertical);
  head(ctx, t, (player ? .04 : -.18) - speed * .18 + .14 * vertical + .05 * Math.sin(t * 1.4), collapse > 0);
  ctx.restore();
}

export function renderPlayer(ctx: Context, player: Player, time: number) {
  const x = player.position.x + player.width / 2;
  const y = player.position.y + player.height;
  ctx.save();
  ctx.translate(x, y);
  if (!player.facingRight) ctx.scale(-1, 1);
  drawTraveller(ctx, time, player);
  ctx.restore();
  const age = player.landingTime;
  if (age < .36 && player.isGrounded && player.landingSpeed > 2) {
    const impact = player.landingSpeed / GAME_CONFIG.maxFallSpeed;
    ctx.fillStyle = `rgba(24,24,24,${(.45 - age) * impact})`;
    for (let i = 0; i < 8; i++) {
      const dx = Math.sin(i * 12.1) * age * 90 * impact;
      ctx.beginPath();
      ctx.arc(x + dx, y - Math.sin(age * 8) * (i + 2), .55 + i / 8, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
}
