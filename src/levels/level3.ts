import { spikeBed } from '../game/spikes';
import type { Checkpoint, Hazard, LevelData, Platform } from '../types/game';

function pier(id: string, x: number, y: number, width: number): Platform {
  return { id, x, y, width, height: 800 - y, type: 'solid' };
}

function span(x: number, y: number, width: number): Platform {
  return { id: 'span-' + x, x, y, width, height: 24, type: 'crumbling' };
}

function pool(x: number, end: number, y: number): Hazard {
  return { id: 'reservoir-' + x, type: 'water', x, y, width: end - x, height: 800 - y, isActive: true };
}

function lamp(x: number, floor: number): Checkpoint {
  return { id: 'lamp-' + x, x, y: floor - 50, width: 40, height: 50, isActivated: false };
}

export const level3: LevelData = {
  id: 'level-3',
  name: 'The Drowned Viaduct',
  theme: 'viaduct',
  width: 6460,
  height: 800,
  playerStart: { x: 95, y: 520 },

  platforms: [
    // A pair of short spans teaches the warning before the longer runs.
    pier('west-bank', 0, 570, 345),
    span(405, 500, 88),
    span(601, 430, 86),
    pier('ferry-stop', 815, 515, 285),
    {
      id: 'ferry', type: 'moving', x: 1190, y: 465, width: 108, height: 22,
      movingConfig: { startX: 1190, endX: 1430, startY: 465, endY: 465, speed: 1.7, currentDirection: 1 },
    },

    // A small raised lip holds the crate on the plate.
    pier('sluice', 1610, 570, 1030),
    pier('stop', 2040, 554, 16),
    pier('spillway', 2980, 570, 990),

    span(4050, 475, 90),
    span(4250, 410, 80),
    span(4460, 455, 76),
    pier('lift-stop', 4680, 510, 260),
    {
      id: 'hoist', type: 'moving', x: 5045, y: 500, width: 104, height: 22,
      movingConfig: { startX: 5045, endX: 5045, startY: 500, endY: 292, speed: 1.65, currentDirection: 1 },
    },
    pier('watchtower', 5250, 244, 190),
    span(5580, 312, 82),
    span(5780, 238, 80),
    span(5985, 275, 80),
    pier('east-bank', 6190, 180, 270),
  ],

  hazards: [
    pool(345, 815, 612), pool(1100, 1610, 612),
    spikeBed('sluice-teeth', 2130, 570, 370, 'steel'),
    pool(2640, 2980, 632),
    spikeBed('spillway-teeth', 3400, 570, 350, 'steel', true),
    pool(3970, 4680, 600), pool(4940, 5250, 563), pool(5440, 6190, 420),
  ],
  pushableObjects: [{
    id: 'ballast', x: 1820, y: 518, width: 52, height: 52, type: 'box',
    velocity: { x: 0, y: 0 }, isBeingPushed: false,
  }],
  switches: [{
    id: 'sluice-plate', type: 'pressurePlate', x: 1970, y: 561, width: 70, height: 9,
    isActivated: false, targetIds: ['sluice-teeth'],
  }],
  ropes: [{ id: 'bell-rope', anchorX: 2795, anchorY: 134, length: 360, angle: 0, angularVelocity: 0 }],
  checkpoints: [
    lamp(890, 515), lamp(1740, 570), lamp(2530, 570), lamp(3160, 570),
    lamp(3830, 570), lamp(4750, 510), lamp(5300, 244),
  ],
  exitZone: { x: 6330, y: 130, width: 80, height: 50 },
  ambientEffects: [{ type: 'rain', intensity: .72 }, { type: 'mist', intensity: .6 }],
};
