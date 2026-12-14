import type { GameState, Rectangle } from '../types/game';
import { clamp } from '../utils/collision';
import { levels } from '../levels';
import { CRUMBLE_SECONDS, GAME_CONFIG } from './constants';

export type Surface = 'earth' | 'wood' | 'stone' | 'steel';
export type Cue =
  | { kind: 'step' | 'land' | 'jump', surface: Surface, strength: number }
  | { kind: 'snap' | 'clank' | 'warning' | 'retract' | 'rise' | 'crack' | 'collapse' }
  | { kind: 'catch' | 'creak' | 'release' | 'switch' | 'checkpoint' | 'exit' | 'finish'
    | 'splash' | 'death' | 'return' | 'thunder' | 'bird' | 'pipes' };

function underfoot({ player, levelData, currentLevel }: GameState): Surface {
  const { x, y } = player.position;
  const onTop = (r: Rectangle) => x < r.x + r.width && x + player.width > r.x
    && Math.abs(y + player.height - r.y) < 1;
  const prop = levelData.pushableObjects.find(onTop);
  if (prop) return prop.type === 'boulder' ? 'stone' : 'wood';
  const floor = levelData.platforms.find(onTop);
  if (floor?.type === 'moving') return 'steel';
  if (levelData.theme === 'viaduct' || floor?.id.startsWith('stone')) return 'stone';
  if (!floor || floor.id.startsWith('ground')) return currentLevel ? 'stone' : 'earth';
  return currentLevel ? 'steel' : 'wood';
}

// Compare committed frames so a re-render (or a held key) can't replay an impact.
export function soundEvents(prev: GameState, game: GameState): Cue[] {
  const p = game.player;
  const last = prev.player;
  if (prev.currentLevel !== game.currentLevel || !prev.isPlaying || prev.isPaused || prev === game) return [];
  if (p.isDead) {
    if (last.isDead) return [];
    if (p.inWater) return [{ kind: 'splash' }];
    if (p.spikeHit) return [{ kind: p.spikeHit === 'thorn' ? 'snap' : 'clank' }, { kind: 'death' }];
    return [{ kind: 'death' }];
  }
  if (last.isDead) return [{ kind: 'return' }];
  if (!game.isPlaying) return [{ kind: game.currentLevel === levels.length - 1 ? 'finish' : 'exit' }];
  const cues: Cue[] = [];
  if (p.isOnRope && !last.isOnRope) cues.push({ kind: 'catch' });
  else if (last.isOnRope && !p.isOnRope) cues.push({ kind: 'release' });
  else if (p.isOnRope && Math.sign(last.velocity.x) !== Math.sign(p.velocity.x)) {
    cues.push({ kind: 'creak' });
  }

  // At low frame rates the player may land and spring back up in one render.
  const landed = (p.isGrounded && !last.isGrounded) || p.landingTime < last.landingTime;
  if (landed && p.landingSpeed > 1) {
    cues.push({ kind: 'land', surface: underfoot(game), strength: p.landingSpeed / GAME_CONFIG.maxFallSpeed });
  } else if (p.isGrounded && last.isGrounded && p.landingTime > .11 && p.stride > last.stride
    && Math.floor(p.stride / Math.PI + .5) !== Math.floor(last.stride / Math.PI + .5)) {
    cues.push({ kind: 'step', surface: underfoot(game), strength: Math.abs(p.velocity.x) / GAME_CONFIG.playerSpeed });
  }
  if (p.isJumping && (!last.isJumping || landed) && !last.isOnRope) {
    cues.push({ kind: 'jump', surface: underfoot(prev), strength: 1 });
  }
  if (game.lastCheckpoint && game.lastCheckpoint !== prev.lastCheckpoint) cues.push({ kind: 'checkpoint' });
  if (game.levelData.switches.some((s, i) => s.isActivated !== prev.levelData.switches[i].isActivated)) {
    cues.push({ kind: 'switch' });
  }
  for (const [i, platform] of game.levelData.platforms.entries()) {
    if (platform.crumbleAge === undefined) continue;
    const before = prev.levelData.platforms[i].crumbleAge;
    if (before === undefined) cues.push({ kind: 'crack' });
    if ((before ?? 0) < CRUMBLE_SECONDS && platform.crumbleAge >= CRUMBLE_SECONDS) cues.push({ kind: 'collapse' });
  }
  for (const [i, bed] of game.levelData.hazards.entries()) {
    if (bed.type !== 'spike' || !bed.isActive || Math.abs(bed.x + bed.width / 2 - p.position.x) > 440) continue;
    const before = prev.levelData.hazards[i];
    if (before.type !== 'spike' || before === bed) continue;
    if (bed.points.some((pt, n) => pt.pressedAt !== before.points[n].pressedAt)) {
      cues.push({ kind: bed.material === 'thorn' ? 'snap' : 'clank' });
    }
    if (!bed.cycling || bed.points.every(pt => pt.pressedAt !== undefined)) continue;
    // Trigger each click on its light pulse, so pausing also pauses the warning.
    if ([.1, .6].some(t => before.warning < t && bed.warning >= t)) cues.push({ kind: 'warning' });
    if (before.lift === 0 && bed.lift > 0) cues.push({ kind: 'rise' });
    if (before.lift === 1 && bed.lift < 1) cues.push({ kind: 'retract' });
  }
  return cues;
}

export function nearbySounds({ player, levelData }: GameState) {
  let saw = 0, pan = 0, water = 0, crusher = 0;
  for (const h of levelData.hazards) {
    if (!h.isActive) continue;
    const dx = h.x + h.width / 2 - player.position.x - player.width / 2;
    const dy = h.y + h.height / 2 - player.position.y - player.height / 2;
    const level = Math.max(0, 1 - Math.hypot(dx, dy) / 440);
    if (h.type === 'saw' && level > saw) {
      saw = level;
      pan = clamp(dx / 290, -.85, .85);
    }
    if (h.type === 'water') water = Math.max(water, level);
    if (h.type === 'crusher') crusher = Math.max(crusher, level);
  }
  const pushing = levelData.pushableObjects.some(o => o.isBeingPushed && Math.abs(o.velocity.x) > .2);
  return { saw, pan, crusher, water, pushing };
}
