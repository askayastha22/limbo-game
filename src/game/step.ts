import type { GameState, InputState, LevelData, Platform, Player, Vector2D } from '../types/game';
import { CRUMBLE_SECONDS, PLAYER_HEIGHT, PLAYER_WIDTH, ROPE_GRAB_DISTANCE } from './constants';
import { updatePlayerPhysics, updatePushablePhysics, updateMovingPlatforms, updateRopePhysics, updateIdleRopePhysics, checkRopeGrab } from './physics';
import { checkHazardCollision, clamp, getPlayerRect, rectIntersect } from '../utils/collision';
import { levels } from '../levels';
import { createPool, enterWater, stepWater } from './water';
import { weatherAt } from './weather';
import { stepSpikes } from './spikes';

function cameraHeight(feet: number, chapter: number) {
  // Show the floor below the forest platforms. The factory rises further
  // and needs a higher view for the upper walkway.
  return clamp(478 + (feet - 620) * (chapter === 0 ? .32 : .51), 235, 478);
}

export function spawn(point: Vector2D, chapter: number) {
  const player: Player = {
    position: { ...point }, velocity: { x: 0, y: 0 },
    width: PLAYER_WIDTH, height: PLAYER_HEIGHT,
    isGrounded: false, isJumping: false, isDead: false, inWater: false,
    isGrabbing: false, isOnRope: false, attachedRopeId: null,
    ropeGrabCooldown: 0, facingRight: true, animationState: 'idle',
    jumpGrace: 0, jumpBuffer: 0, jumpHeld: false,
    stride: 0, landingTime: 1, landingSpeed: 0, deathTime: 0,
  };
  const camera = { x: point.x + 90, y: cameraHeight(point.y + PLAYER_HEIGHT, chapter), zoom: 1, shake: 0 };
  return { player, camera };
}

export function start(chapter: number): GameState {
  const levelData = levels[chapter];
  return {
    pools: levelData.hazards.filter(h => h.type === 'water' && h.isActive).map(createPool),
    isPlaying: true, isPaused: false, currentLevel: chapter, elapsed: 0,
    ...spawn(levelData.playerStart, chapter), lastCheckpoint: null, deathCount: 0, levelData,
  };
}

export function retry(game: GameState): GameState {
  const { currentLevel, lastCheckpoint } = game;
  const initial = levels[currentLevel];
  let levelData = game.levelData;
  if (initial.theme === 'viaduct') {
    // Repair spans and return the rope to reach. A misplaced crate can be
    // recovered at the sluice, but the solved crossing stays open beyond it.
    const pastSluice = lastCheckpoint && lastCheckpoint.x > initial.switches[0].x;
    levelData = {
      ...levelData, ropes: initial.ropes, platforms: initial.platforms,
      ...(!pastSluice && { pushableObjects: initial.pushableObjects, switches: initial.switches, hazards: initial.hazards }),
    };
  }
  return { ...game, ...spawn(lastCheckpoint ?? initial.playerStart, currentLevel), levelData, isPaused: false };
}

function crumble(platform: Platform, player: Player, dt: number): Platform {
  if (platform.type !== 'crumbling') return platform;
  if (platform.crumbleAge !== undefined) {
    return { ...platform, crumbleAge: platform.crumbleAge + dt / 1000 };
  }
  const { x, y } = player.position;
  if (player.isGrounded && y + player.height === platform.y &&
      x < platform.x + platform.width && x + player.width > platform.x) {
    return { ...platform, crumbleAge: 0 };
  }
  return platform;
}

function advanceSpikes(level: LevelData, elapsed: number) {
  return level.hazards.map(h => h.type === 'spike' ? stepSpikes(h, level.pushableObjects, elapsed) : h);
}

function switches(level: LevelData, player: Player, input: InputState) {
  const rect = getPlayerRect(player);
  return level.switches.map(sw => {
    const active = sw.type === 'pressurePlate'
      ? rectIntersect(rect, sw) || level.pushableObjects.some(obj => rectIntersect(obj, sw))
      : sw.isActivated || (rectIntersect(rect, sw) && input.action);
    if (active === sw.isActivated) return sw;
    level.hazards = level.hazards.map(h => sw.targetIds.includes(h.id) ? { ...h, isActive: !active } : h);
    return { ...sw, isActivated: active };
  });
}

// Travel with a lift before applying the player's own movement. This also
// keeps a stationary rider's stride and footstep sounds still.
function ridePlatform({ player, levelData }: GameState, platforms: Platform[]) {
  if (!player.isGrounded) return player;
  const { x, y } = player.position;
  const i = levelData.platforms.findIndex(p => p.type === 'moving' && y + player.height === p.y
    && x < p.x + p.width && x + player.width > p.x);
  if (i < 0) return player;
  const from = levelData.platforms[i];
  const to = platforms[i];
  return { ...player, position: { x: x + (to.x - from.x), y: y + (to.y - from.y) } };
}

export function step(prev: GameState, input: InputState, dt: number): GameState {
  if (!prev.isPlaying || prev.isPaused) return prev;
  if (prev.player.isDead && prev.player.deathTime > 1.6) return prev;
  const elapsed = prev.elapsed + dt / 1000;
  const weather = weatherAt(elapsed, prev.levelData.theme);
  const rain = weather.type === 'rain' ? weather.intensity : 0;
  const pools = prev.pools.map(pool => stepWater(pool, elapsed, rain));
  if (prev.player.isDead) {
    return {
      ...prev, elapsed, pools, player: { ...prev.player, deathTime: prev.player.deathTime + dt / 1000 },
      // Let a rising row finish its stroke after first contact at the soles.
      levelData: { ...prev.levelData, hazards: advanceSpikes(prev.levelData, elapsed) },
      camera: { ...prev.camera, shake: prev.camera.shake * .78 },
    };
  }
  const level = { ...prev.levelData };
  level.platforms = updateMovingPlatforms(level.platforms, dt);
  let solid = level.platforms;
  if (level.platforms.some(p => p.type === 'crumbling')) {
    level.platforms = level.platforms.map(p => crumble(p, prev.player, dt));
    solid = level.platforms.filter(p => (p.crumbleAge ?? 0) < CRUMBLE_SECONDS);
    for (const span of level.platforms) {
      if (span.crumbleAge === undefined || span.crumbleAge < CRUMBLE_SECONDS) continue;
      const pool = pools.find(p => span.x >= p.x && span.x < p.x + p.width);
      if (!pool) continue;
      // The first tumbling stone displaces water as it reaches the surface.
      const impact = CRUMBLE_SECONDS + Math.sqrt((pool.y - span.y - span.height) / 670);
      if (span.crumbleAge >= impact && span.crumbleAge - dt / 1000 < impact) {
        enterWater([pool], { ...span, y: pool.y }, { x: 0, y: 7 });
      }
    }
  }
  const rider = ridePlatform(prev, level.platforms);
  level.pushableObjects = updatePushablePhysics(level.pushableObjects, rider, solid, input, dt, pools);
  const grab = checkRopeGrab(rider, level.ropes, input, ROPE_GRAB_DISTANCE);
  let player = grab.player;
  level.ropes = grab.ropes.map(rope => {
    if (player.attachedRopeId !== rope.id) return updateIdleRopePhysics(rope, dt);
    const swing = updateRopePhysics(rope, player, input, dt);
    player = swing.player;
    return swing.rope;
  });
  player = updatePlayerPhysics(player, input, { ...level, platforms: solid }, dt);
  level.switches = switches(level, player, input);
  level.hazards = advanceSpikes(level, elapsed);
  const rect = getPlayerRect(player);
  const inWater = enterWater(pools, rect, player.velocity);
  const hit = level.hazards.find(h => h.type !== 'water' && checkHazardCollision(player, h));
  const dead = inWater || rect.y > level.height || !!hit;
  if (dead) {
    const spikeHit = hit?.type === 'spike' ? hit.material : undefined;
    player = { ...player, isDead: true, inWater, spikeHit, animationState: 'dying' };
  }

  let checkpoint = prev.lastCheckpoint;
  level.checkpoints = level.checkpoints.map(cp => {
    if (dead || cp.isActivated || !rectIntersect(rect, cp)) return cp;
    checkpoint = { x: cp.x, y: cp.y + cp.height - player.height };
    return { ...cp, isActivated: true };
  });

  // Follow jumps gently but catch up on long drops before the player leaves the frame.
  const lead = player.facingRight ? 92 : -58;
  const targetX = rect.x + rect.width / 2 + lead;
  const targetY = cameraHeight(rect.y + rect.height, prev.currentLevel);
  const camera = {
    x: prev.camera.x + (targetX - prev.camera.x) * .078,
    y: clamp(prev.camera.y + (targetY - prev.camera.y) * (player.isGrounded ? .065 : .025),
      rect.y + rect.height - 206, rect.y + 184),
    zoom: 1,
    shake: dead ? 1 : 0,
  };
  return {
    ...prev, player, elapsed, pools, camera, levelData: level, lastCheckpoint: checkpoint,
    deathCount: prev.deathCount + Number(dead),
    isPlaying: dead || !rectIntersect(rect, level.exitZone),
  };
}
