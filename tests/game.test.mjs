import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Load the same TypeScript modules as the game without opening a port.
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
const { start, spawn, step, retry } = await vite.ssrLoadModule('/src/game/step.ts');
const { soundEvents, nearbySounds } = await vite.ssrLoadModule('/src/game/soundEvents.ts');
const { stepWater, surfaceAt, enterWater } = await vite.ssrLoadModule('/src/game/water.ts');
const { updatePushablePhysics } = await vite.ssrLoadModule('/src/game/physics.ts');
const { checkHazardCollision } = await vite.ssrLoadModule('/src/utils/collision.ts');
const { exposedSpike, stepSpikes } = await vite.ssrLoadModule('/src/game/spikes.ts');
await vite.close();

const idle = { left: false, right: false, jump: false, action: false };
const dt = 1000 / 60;

// A number is the takeoff position for a running jump. Pairs specify
// [position, frames held] for the shorter hops between close obstacles.
const paths = [
  [240, 420, 587, 920, [1044, 14], [1190, 14], 1355, 1635, 1920, 2310, 2440, 2620,
    2825, [3000, 11], [3230, 12], 3430, 3580, 3770],
  [103, 308, 518, 746, 903, 1042, 1296, 1650, 1895, 2676, 2770, 3050, 3210, 3385,
    [3590, 3], [3780, 1], 3937, 4080, 4280, 4490],
];

paths.forEach((jumps, chapter) => {
  const initial = start(chapter);
  const { name } = initial.levelData;
  test(name + ' can be completed from the start', () => {
    const original = structuredClone(initial);
    let game = initial;
    let next = 0;
    let hold = 0;
    for (let frame = 0; frame < 1300 && game.isPlaying; frame++) {
      const x = game.player.position.x;
      const jump = jumps[next];
      const [position, frames = 18] = Array.isArray(jump) ? jump : [jump];
      if (game.player.isGrounded && x >= position) {
        hold = frames;
        next++;
      }
      game = step(game, { ...idle, right: true, jump: hold-- > 0 }, dt);
      assert.equal(game.player.isDead, false, 'Died near x=' + x);
    }
    assert.equal(game.isPlaying, false);
    assert.deepEqual(initial, original, 'A simulation step changed the initial state');
  });

});

for (const chapter of [0, 1, 2]) {
  const initial = start(chapter);
  const { name, checkpoints } = initial.levelData;
  test(name + ' has safe checkpoint spawns', () => {
    for (const cp of checkpoints) {
      const position = { x: cp.x, y: cp.y + cp.height - initial.player.height };
      let game = { ...initial, ...spawn(position, chapter) };
      for (let frame = 0; frame < 60; frame++) game = step(game, idle, dt);
      assert.equal(game.player.isDead, false, cp.id);
      assert.ok(game.player.isGrounded, cp.id);
      assert.deepEqual(game.player.position, position, cp.id);
    }
  });
}

test('Falling out of the level triggers a single death', () => {
  let game = { ...start(0), ...spawn({ x: 1330, y: 597 }, 0) };
  for (let frame = 0; frame < 150; frame++) game = step(game, idle, dt);
  assert.ok(game.player.isDead);
  assert.equal(game.deathCount, 1);
});

test('A running jump has one takeoff, one wooden landing and no midair footsteps', () => {
  let game = start(0);
  const cues = [];
  for (let frame = 0; frame < 90; frame++) {
    const last = game;
    game = step(last, { ...idle, right: frame >= 15, jump: frame >= 48 && frame < 66 }, dt);
    for (const cue of soundEvents(last, game)) {
      if (cue.kind === 'step') assert.ok(game.player.isGrounded);
      cues.push(cue);
    }
  }
  assert.ok(cues.some(c => c.kind === 'step'));
  assert.deepEqual(cues.filter(c => c.kind !== 'step').map(c => [c.kind, c.surface]),
    [['land', 'earth'], ['jump', 'earth'], ['land', 'wood']]);
  assert.deepEqual(soundEvents(game, game), []);
});

test('The switch clicks once and silences nearby machinery', () => {
  let game = { ...start(1), ...spawn({ x: 2155, y: 570 }, 1) };
  game = step(game, idle, dt);
  assert.ok(nearbySounds(game).crusher > 0);
  const press = { ...idle, action: true };
  const activated = step(game, press, dt);
  assert.deepEqual(soundEvents(game, activated), [{ kind: 'switch' }]);
  assert.equal(nearbySounds(activated).crusher, 0);
  assert.deepEqual(soundEvents(activated, step(activated, press, dt)), []);
});

test('Water, death and retry trigger separate cues only once', () => {
  const game = { ...start(0), ...spawn({ x: 833, y: 625 }, 0) };
  const dead = step(game, idle, dt);
  assert.deepEqual(soundEvents(game, dead), [{ kind: 'splash' }]);
  assert.deepEqual(soundEvents(dead, step(dead, idle, dt)), []);
  assert.deepEqual(soundEvents(dead, { ...dead, ...spawn(game.levelData.playerStart, 0) }), [{ kind: 'return' }]);
  const fall = { ...start(0), ...spawn({ x: 1330, y: 730 }, 0) };
  assert.deepEqual(soundEvents(fall, step(fall, idle, dt)), [{ kind: 'death' }]);
});

function advance(game, frames, input = {}) {
  for (let i = 0; i < frames; i++) game = step(game, { ...idle, ...input }, dt);
  return game;
}

test('A held jump clears 120 units with a gradual apex and a shorter tap stays low', () => {
  const standing = advance(start(0), 30);
  function jump(hold) {
    let game = standing;
    let height = 0;
    for (let frame = 1; frame < 80; frame++) {
      const last = game.player;
      game = advance(game, 1, { jump: frame <= hold });
      const p = game.player;
      height = Math.max(height, standing.player.position.y - p.position.y);
      if (p.isGrounded) return { height, seconds: frame / 60, impact: p.landingSpeed };
      if (frame > 1) assert.ok(Math.abs(p.velocity.y - last.velocity.y) < 1.4);
    }
    assert.fail('Jump never landed');
  }
  const full = jump(60);
  const small = jump(2);
  assert.ok(full.height > 130 && full.height < 150);
  assert.ok(full.seconds >= .8 && full.seconds <= .9);
  assert.ok(small.height > 50 && small.height < 80);
  assert.ok(small.impact < full.impact);
});

test('A long drop takes time to accelerate and settles without bouncing', () => {
  let game = { ...start(0), ...spawn({ x: 100, y: 170 }, 0) };
  game = advance(game, 40);
  assert.equal(game.player.isGrounded, false);
  assert.ok(game.player.velocity.y <= 12);
  game = advance(game, 10);
  assert.equal(game.player.position.y, 570);
  assert.equal(game.player.velocity.y, 0);
  assert.equal(game.player.landingSpeed, 12);
  assert.ok(advance(game, 10).player.landingTime > .15);
});

test('A late jump off a ledge works, but there is no midair double jump', () => {
  const ledge = advance({ ...start(0), ...spawn({ x: 793, y: 300 }, 0) }, 1);
  assert.ok(ledge.player.isGrounded);
  const off = advance(ledge, 6, { right: true });
  assert.ok(!off.player.isGrounded);
  const jumped = advance(off, 1, { jump: true });
  assert.ok(jumped.player.velocity.y < -10);
  const again = advance(advance(jumped, 3), 1, { jump: true });
  assert.ok(again.player.velocity.y > jumped.player.velocity.y);
  const late = advance(advance(off, 7), 1, { jump: true });
  assert.ok(late.player.velocity.y > 0);
});

test('A tap just before landing queues one hop and an earlier tap expires', () => {
  const falling = advance(start(0), 15);
  const queued = advance(advance(falling, 1, { jump: true }), 4);
  assert.ok(queued.player.isJumping && queued.player.velocity.y < 0);
  assert.ok(advance(queued, 55).player.isGrounded);
  const expired = advance(advance(start(0), 1, { jump: true }), 24);
  assert.ok(expired.player.isGrounded);
});

test('Moving platforms carry a rider through a reversal without phantom footsteps', () => {
  for (const [chapter, id] of [[0, 'moving-1'], [1, 'moving-2']]) {
    const startState = start(chapter);
    const platform = startState.levelData.platforms.find(p => p.id === id);
    // Stand in the 50-unit gap between the catwalks above the lift.
    let game = { ...startState, ...spawn({ x: platform.x + 10, y: platform.y - 50 }, chapter) };
    game = advance(game, 1);
    const offset = game.player.position.x - game.levelData.platforms.find(p => p.id === id).x;
    for (let i = 0; i < 120; i++) {
      const previous = game;
      game = advance(game, 1);
      const lift = game.levelData.platforms.find(p => p.id === id);
      assert.ok(game.player.isGrounded);
      assert.equal(game.player.position.y + game.player.height, lift.y);
      assert.equal(game.player.position.x - lift.x, offset);
      assert.equal(game.player.stride, 0);
      assert.deepEqual(soundEvents(previous, game), []);
    }
  }
});

test('Letting go coasts farther in the air than on the ground', () => {
  const running = advance(advance(start(0), 30), 24, { right: true });
  const jump = advance(running, 1, { right: true, jump: true });
  const stopped = advance(running, 18);
  const coast = advance(jump, 18, { jump: true });
  const brakingDistance = stopped.player.position.x - running.player.position.x;
  assert.equal(stopped.player.velocity.x, 0);
  assert.ok(brakingDistance > 8 && brakingDistance < 14);
  assert.ok(coast.player.position.x - jump.player.position.x > 2 * brakingDistance);
});

test('Swinging transfers momentum into the release and allows a landing', () => {
  let game = advance({ ...start(0), ...spawn({ x: 1750, y: 450 }, 0) }, 1);
  game = advance(game, 9, { right: true, jump: true });
  game = advance(game, 21, { right: true, action: true });
  assert.ok(game.player.isOnRope);
  game = advance(game, 45, { left: true });
  game = advance(game, 63, { right: true });
  const vx = game.player.velocity.x;
  assert.ok(vx > 1);
  const release = advance(game, 1, { jump: true, right: true });
  assert.ok(!release.player.isOnRope);
  assert.ok(Math.abs(release.player.velocity.x - vx) < .5);
  const landing = advance(release, 76, { right: true });
  assert.ok(landing.player.isGrounded && !landing.player.isDead);
});

test('Faster impacts displace more water, travel outwards and settle', () => {
  const pool = start(1).pools[1];
  const rect = { x: 1385, y: 610, width: 30, height: 50 };
  let calm = stepWater(pool, 0, 0);
  let fast = stepWater(pool, 0, 0);
  let slow = stepWater(pool, 0, 0);
  enterWater([fast], rect, { x: 0, y: 12 });
  enterWater([slow], rect, { x: 0, y: 3 });
  assert.ok(fast.particles.length > slow.particles.length);
  assert.equal(pool.particles.length, 0);
  let away = 0;
  for (let i = 1; i <= 240; i++) {
    fast = stepWater(fast, i / 60, 0);
    slow = stepWater(slow, i / 60, 0);
    calm = stepWater(calm, i / 60, 0);
    if (i === 2) assert.ok(surfaceAt(fast, 1400) > surfaceAt(slow, 1400) + 2);
    away = Math.max(away, Math.abs(surfaceAt(fast, 1450) - surfaceAt(calm, 1450)));
  }
  assert.ok(away > .3);
  assert.equal(fast.particles.length, 0);
  assert.ok(fast.heightField.every((v, i) => Math.abs(v - calm.heightField[i]) < .05));
});

test('Rain and repeated impacts remain bounded over five simulated minutes', () => {
  let pool = start(1).pools[1];
  const body = { x: 1310, y: 638, width: 30, height: 50 };
  let peak = 0;
  for (let i = 0; i < 60 * 300; i++) {
    pool = stepWater(pool, i / 60, 1);
    if (i % 73 === 0) enterWater([pool], { ...body, x: 1300 + i % 170 }, { x: 2, y: 12 });
    for (const v of pool.heightField) peak = Math.max(peak, Math.abs(v));
    assert.ok(pool.particles.length < 100);
  }
  assert.ok(peak > 4 && peak < 15);
});

test('Wood settles near half-submersion while stone sinks', () => {
  const game = start(1);
  let pool = game.pools[1];
  let objects = ['box', 'boulder'].map((type, i) => ({
    ...game.levelData.pushableObjects[0], type, x: 1320 + i * 100, y: 550,
  }));
  for (let i = 0; i < 180; i++) {
    pool = stepWater(pool, i / 60, 0);
    objects = updatePushablePhysics(objects, game.player, [], idle, dt, [pool]);
  }
  const [box, stone] = objects;
  assert.ok(Math.abs(box.y + box.height / 2 - surfaceAt(pool, box.x + box.width / 2)) < 2);
  assert.ok(stone.y > pool.y + pool.height);
});

test('Water contact follows crests and troughs, then continues after entry', () => {
  const drop = (offset) => {
    const game = start(1);
    game.pools[1].heightField.fill(offset);
    return advance({ ...game, ...spawn({ x: 1385, y: 599 }, 1) }, 1);
  };
  const crest = drop(-3);
  const trough = drop(3);
  assert.ok(crest.player.inWater && crest.player.isDead);
  assert.ok(!trough.player.inWater && !trough.player.isDead);
  assert.ok(crest.pools[1].particles.length > 0);
  assert.notDeepEqual(advance(crest, 8).pools[1].heightField, crest.pools[1].heightField);
});

test('Uneven rendering intervals leave the same ripples after rain', () => {
  const game = { ...start(0), elapsed: 54 };
  function frames(intervals) {
    let state = game;
    let remaining = 0;
    for (let i = 0; i < 400; i++) {
      remaining += intervals[i % intervals.length];
      while (remaining >= dt) {
        state = advance(state, 1);
        remaining -= dt;
      }
    }
    return state;
  }
  const steady = frames([20]);
  const uneven = frames([7, 8, 42, 23]);
  assert.ok(steady.pools[0].particles.length > 0);
  assert.deepEqual(steady.pools, uneven.pools);
});

const spikes = (game, id) => game.levelData.hazards.find(h => h.id === id);
const boots = (center, soles) => spawn({ x: center - 15, y: soles - 50 }, 0).player;

test('Only the exposed tip and slopes can catch the boots', () => {
  for (const bed of [spikes(start(0), 'spike-1'), spikes(start(1), 'spike-5')]) {
    const tip = exposedSpike(bed, bed.points[0]);
    // The movement box can overlap the bed without either foot touching.
    assert.equal(checkHazardCollision(boots(bed.x - 8, 620), bed), false);
    assert.equal(checkHazardCollision(boots(tip.x, tip.y), bed), false);
    assert.ok(checkHazardCollision(boots(tip.x, tip.y + 3), bed));
    const halfSlope = (tip.x + tip.left) / 2;
    const above = boots(halfSlope - 6.6, (tip.y + tip.base) / 2 - 1);
    assert.equal(checkHazardCollision(above, bed), false);
    const below = boots(halfSlope - 6.6, (tip.y + tip.base) / 2 + 4);
    assert.ok(checkHazardCollision(below, bed));
    assert.equal(checkHazardCollision(below, { ...bed, isActive: false }), false);
  }
});

test('Weight clears only covered points, and only at ground level', () => {
  const bed = spikes(start(0), 'spike-1');
  const box = { ...start(0).levelData.pushableObjects[1], x: bed.x };
  assert.equal(stepSpikes(bed, [{ ...box, y: 510 }], 1), bed);
  const partial = stepSpikes(bed, [box], 1);
  const cleared = stepSpikes(partial, [], 2);
  assert.equal(checkHazardCollision(boots(bed.x + 18, 620), cleared), false);
  assert.ok(checkHazardCollision(boots(bed.x + 68, 620), cleared));
  assert.ok(checkHazardCollision(boots(bed.x + 18, 620), bed));
});

test('A pushed crate clears a path that survives retry and resets on chapter start', () => {
  for (const [chapter, id, x, frames, cue] of [[0, 'spike-1', 950, 118, 'snap'], [1, 'spike-5', 3605, 65, 'clank']]) {
    let game = { ...start(chapter), ...spawn({ x, y: 570 }, chapter) };
    const sounds = [];
    for (let i = 0; i < frames; i++) {
      const next = advance(game, 1, { right: true, action: true });
      sounds.push(...soundEvents(game, next).map(c => c.kind));
      game = next;
    }
    const bed = spikes(game, id);
    assert.ok(!game.player.isDead && game.player.position.x > bed.x);
    assert.equal(sounds.filter(c => c === cue).length, bed.points.length);
    assert.ok(bed.points.every(p => p.pressedAt !== undefined));
    const retry = advance({ ...game, ...spawn(game.lastCheckpoint, chapter) }, 1);
    assert.equal(checkHazardCollision(boots(bed.x + 10, 620), spikes(retry, id)), false);
    assert.ok(checkHazardCollision(boots(bed.x + 10, 620), spikes(start(chapter), id)));
  }
});

test('Factory cycle retracts, gives two warnings, then rises. Pause freezes the cycle', () => {
  let game = { ...start(1), ...spawn({ x: 3810, y: 570 }, 1) };
  const cues = [];
  for (let i = 0; i < 288; i++) {
    const next = advance(game, 1);
    const bed = spikes(next, 'spike-6');
    if (bed.warning) {
      assert.equal(checkHazardCollision(boots(3900, 620), bed), false);
      const paused = { ...next, isPaused: true };
      assert.equal(advance(paused, 10), paused);
    }
    const events = soundEvents(game, next);
    cues.push(...events.map(c => c.kind));
    if (events.some(c => c.kind === 'warning')) assert.ok(bed.warning > 0);
    if (i === 125) {
      assert.ok(bed.lift > .4 && bed.lift < .6);
      assert.equal(checkHazardCollision(boots(3900, 601), bed), false);
      assert.ok(checkHazardCollision(boots(3900, 612), bed));
    }
    game = next;
  }
  assert.deepEqual(cues, ['retract', 'warning', 'warning', 'rise']);
  assert.ok(checkHazardCollision(boots(3900, 601), spikes(game, 'spike-6')));
});

test('A retracted row allows a crossing but catches a player who stays through the rise', () => {
  const down = advance({ ...start(1), ...spawn({ x: 3810, y: 570 }, 1) }, 150);
  const crossing = advance(down, 40, { right: true });
  assert.ok(crossing.player.position.x > 3950 && !crossing.player.isDead);
  let waiting = { ...down, ...spawn({ x: 3885, y: 570 }, 1) };
  const cues = [];
  for (let i = 0; i < 180; i++) {
    const next = advance(waiting, 1);
    cues.push(...soundEvents(waiting, next).map(c => c.kind));
    waiting = next;
  }
  assert.equal(waiting.deathCount, 1);
  assert.equal(spikes(waiting, 'spike-6').lift, 1, 'The row should finish rising after contact');
  assert.deepEqual(cues, ['warning', 'warning', 'rise', 'clank', 'death']);
});

test('The Drowned Viaduct is completable with normal controls through every checkpoint', () => {
  const initial = start(2);
  const original = structuredClone(initial);
  let game = initial;
  const cues = [];
  // Each pair holds a keyboard chord for a number of fixed simulation ticks.
  // No position changes, retries or clock adjustments between sections.
  const route = [
    ['', 60], ['r', 41], ['rj', 20], ['r', 24], ['rj', 20], ['r', 27], ['rj', 23], ['r', 64],
    ['', 219], ['r', 15], ['rj', 21], ['r', 21], ['', 133], ['r', 10], ['rj', 23], ['r', 44],
    ['', 22], ['re', 133], ['', 19], ['rj', 21], ['r', 131], ['', 22],
    ['r', 13], ['rj', 19], ['re', 39], ['rj', 21], ['r', 55], ['', 19],
    ['r', 159], ['', 25], ['r', 17], ['rj', 20], ['r', 24], ['rj', 19], ['r', 26],
    ['rj', 20], ['r', 34], ['rj', 21], ['r', 39], ['', 27],
    ['r', 24], ['', 18], ['r', 11], ['rj', 21], ['r', 20], ['', 87],
    ['r', 7], ['rj', 21], ['r', 24], ['', 24],
    ['r', 20], ['rj', 21], ['r', 37], ['rj', 22], ['r', 23], ['rj', 21], ['r', 36], ['rj', 19], ['r', 58],
  ];
  for (const [keys, frames] of route) {
    for (let f = 0; f < frames && game.isPlaying; f++) {
      const prev = game;
      game = advance(prev, 1, { right: keys.includes('r'), jump: keys.includes('j'), action: keys.includes('e') });
      assert.ok(!game.player.isDead, 'Died at x=' + game.player.position.x);
      cues.push(...soundEvents(prev, game).map(c => c.kind));
    }
  }
  assert.ok(!game.isPlaying);
  assert.equal(cues.at(-1), 'finish');
  assert.equal(cues.filter(c => c === 'checkpoint').length, 7);
  assert.equal(cues.filter(c => c === 'crack').length, 8);
  assert.ok(cues.includes('switch') && cues.includes('catch') && cues.includes('release'));
  assert.deepEqual(initial, original);
});

test('A failing span warns, drops into the water, and returns on retry', () => {
  let game = advance({ ...start(2), ...spawn({ x: 426, y: 450 }, 2) }, 1);
  const cues = [];
  let splash = false;
  for (let i = 0; i < 90; i++) {
    const next = advance(game, 1);
    if (!next.player.isDead && next.pools[0].particles.some(p => p.type === 'bubble')) splash = true;
    cues.push(...soundEvents(game, next).map(c => c.kind));
    game = next;
  }
  assert.deepEqual(cues, ['crack', 'collapse', 'splash']);
  assert.ok(splash && game.player.inWater);
  const restart = retry(game);
  assert.equal(restart.levelData.platforms[1].crumbleAge, undefined);
  assert.equal(restart.deathCount, 1);
  assert.equal(restart.player.isDead, false);
});

test('The factory transfers to the viaduct without playing the ending', () => {
  const game = { ...start(1), ...spawn({ x: 4701, y: 210 }, 1) };
  const exit = advance(game, 1);
  assert.equal(exit.isPlaying, false);
  assert.deepEqual(soundEvents(game, exit), [{ kind: 'exit' }]);
  assert.equal(start(exit.currentLevel + 1).levelData.id, 'level-3');
});

test('The sluice needs the crate to stay open, and a retry recovers misplaced ballast', () => {
  const before = advance({ ...start(2), ...spawn({ x: 1740, y: 520 }, 2) }, 1);
  const partial = advance(before, 60, { right: true, action: true });
  assert.ok(partial.levelData.pushableObjects[0].x > 1820);
  assert.equal(retry(partial).levelData.pushableObjects[0].x, 1820);
  const pressed = advance(before, 135, { right: true, action: true });
  assert.equal(spikes(pressed, 'sluice-teeth').isActive, false);
  const across = advance({ ...pressed, ...spawn({ x: 2530, y: 520 }, 2) }, 1);
  assert.equal(spikes(retry(across), 'sluice-teeth').isActive, false);
  const empty = advance({ ...before, ...spawn({ x: 1980, y: 520 }, 2) }, 1);
  assert.equal(spikes(empty, 'sluice-teeth').isActive, false);
  assert.equal(spikes(advance(empty, 4, { jump: true }), 'sluice-teeth').isActive, true);
});

test('Holding the initial jump through a rope grab waits for a new press to release', () => {
  const jump = { jump: true, action: true, right: true };
  const bank = advance({ ...start(2), ...spawn({ x: 2530, y: 520 }, 2) }, 1);
  const launch = advance(bank, 13, { right: true });
  const hanging = advance(launch, 55, jump);
  assert.ok(hanging.player.isOnRope);
  const swing = advance(hanging, 1, { right: true });
  assert.equal(advance(swing, 1, jump).player.isOnRope, false);
});
