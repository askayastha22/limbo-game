import type { PushableObject, SpikeBed, SpikePoint } from '../types/game';

export function spikeBed(id: string, x: number, floor: number, width: number, material: SpikeBed['material'], cycling = false): SpikeBed {
  const wild = material === 'thorn';
  const height = wild ? 32 : 28;
  // Leave a solid end cap on either side for the warning lamps.
  const inset = cycling ? 12 : 0;
  const count = Math.max(1, Math.round((width - 2 * inset) / 14));
  const spacing = (width - 2 * inset) / count;
  const points = Array.from({ length: count }, (_, i) => {
    const center = x + inset + (i + .5) * spacing;
    const lean = wild ? .28 * spacing * Math.sin(x + i * 2.1) : 0;
    const end = i === 0 || i === count - 1;
    const scale = wild ? (end ? .66 : .86 + .14 * Math.cos(x + i * 4)) : 1;
    return { x: center, tipX: center + lean, height: height * scale, halfWidth: spacing * (wild ? .47 : .37) };
  });
  return {
    type: 'spike', id, x, y: floor - height, width, height, isActive: true,
    material, points, cycling, lift: 1, warning: 0,
  };
}

// Both the renderer and the collision test use this exposed triangle.
// Steel slides through the floor, so only the narrow tip shows at first.
export function exposedSpike(bed: SpikeBed, point: SpikePoint) {
  if (!bed.isActive || bed.lift <= 0 || point.pressedAt !== undefined) return null;
  const base = bed.y + bed.height;
  const half = point.halfWidth * bed.lift;
  return { left: point.x - half, right: point.x + half, base, x: point.tipX, y: base - point.height * bed.lift };
}

function cycle(elapsed: number) {
  const t = elapsed % 4.8;
  // Stay raised, slide down, then give two light pulses before rising.
  if (t < 1.9) return { lift: 1, warning: 0 };
  if (t < 2.3) return { lift: Math.cos((t - 1.9) / .4 * Math.PI / 2) ** 2, warning: 0 };
  if (t < 3.8) return { lift: 0, warning: 0 };
  if (t < 4.6) return { lift: 0, warning: (t - 3.8) / .8 };
  return { lift: Math.sin((t - 4.6) / .2 * Math.PI / 2) ** 2, warning: 0 };
}

export function stepSpikes(bed: SpikeBed, objects: PushableObject[], elapsed: number): SpikeBed {
  if (!bed.isActive) return bed;
  const floor = bed.y + bed.height;
  let points = bed.points;
  // Weight snaps individual thorns or jams individual sockets. Keep that
  // path open on a checkpoint retry, without changing the chapter template.
  for (const obj of objects) {
    if (obj.x >= bed.x + bed.width || obj.x + obj.width <= bed.x ||
        Math.abs(obj.y + obj.height - floor) > 1) continue;
    for (const [i, point] of points.entries()) {
      if (point.pressedAt !== undefined || point.x < obj.x || point.x >= obj.x + obj.width) continue;
      if (points === bed.points) points = points.slice();
      points[i] = { ...point, pressedAt: elapsed };
    }
  }
  if (!bed.cycling) return points === bed.points ? bed : { ...bed, points };
  return { ...bed, points, ...cycle(elapsed) };
}
