import type { Cue, Surface, nearbySounds } from './soundEvents';

const random = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

export type Environment = ReturnType<typeof nearbySounds> & {
  factory: boolean, rain: number, snow: number, quiet: boolean,
};

// All times are on the audio clock. The same instruments work in a live game
// or an OfflineAudioContext when scoring a recording.
export function createSound(ctx: BaseAudioContext) {
  function gain(output: AudioNode, value = 1) {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(output);
    return node;
  }

  function band(hz: number, q: number) {
    const node = ctx.createBiquadFilter();
    node.type = 'bandpass';
    node.frequency.value = hz;
    node.Q.value = q;
    return node;
  }

  const master = gain(ctx.destination, 0);
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 8;
  compressor.ratio.value = 5;
  compressor.attack.value = .003;
  compressor.release.value = .18;
  compressor.connect(master);
  const effects = gain(compressor);
  const ambience = gain(compressor);

  // A shared, diffuse stereo tail. Leave a small gap before the first
  // reflections so the contact of a foot or the lever stays distinct.
  const space = ctx.createConvolver();
  const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.35), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const samples = impulse.getChannelData(c);
    for (let i = Math.floor(ctx.sampleRate * .027); i < samples.length; i++) {
      samples[i] = random(-1, 1) * (1 - i / samples.length) ** 3;
    }
  }
  space.buffer = impulse;
  const reflections = gain(compressor, .19);
  effects.connect(space).connect(reflections);

  // Start at a fresh point in the texture for each impact. The two channels
  // are independent so the wind and rain surround the centred close sounds.
  const noise = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const samples = noise.getChannelData(c);
    for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
  }

  function texture(hz: number, q: number, output: AudioNode, at: number, duration?: number) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = band(hz, q);
    src.connect(filter).connect(output);
    src.start(at, random(0, noise.duration));
    if (duration) src.stop(at + duration);
    return filter.frequency;
  }

  function envelope(at: number, length: number, volume: number, attack: number) {
    const node = gain(effects, 0);
    node.gain.setValueAtTime(0, at);
    node.gain.linearRampToValueAtTime(volume, at + attack);
    node.gain.exponentialRampToValueAtTime(.0001, at + length);
    return node;
  }

  function rustle(at: number, hz: number, end: number, length: number, volume: number, attack = .004, q = .85) {
    const frequency = texture(hz, q, envelope(at, length, volume, attack), at, length);
    frequency.setValueAtTime(hz, at);
    frequency.exponentialRampToValueAtTime(end, at + length * .6);
  }

  function tone(at: number, hz: number, end: number, length: number, volume: number, attack = .003) {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + length * .55);
    osc.connect(envelope(at, length, volume, attack));
    osc.start(at);
    osc.stop(at + length);
  }

  // Continuous sources are built once. Slow modulation moves the air and
  // machinery independently of the game's render rate.
  function modulate(param: AudioParam, rate: number, depth: number) {
    const wave = ctx.createOscillator();
    const amount = ctx.createGain();
    wave.frequency.value = rate;
    amount.gain.value = depth;
    wave.connect(amount).connect(param);
    wave.start();
  }

  const distance = ctx.createBiquadFilter();
  distance.type = 'lowpass';
  distance.frequency.value = 1650;
  distance.Q.value = -3;
  distance.connect(ambience);
  const forest = gain(distance, 0);
  const mill = gain(distance, 0);
  const rain = gain(ambience, 0);
  const water = gain(ambience, 0);
  const crusher = gain(ambience, 0);
  const drag = gain(ambience, 0);
  const position = ctx.createStereoPanner();
  position.connect(ambience);
  const saw = gain(position, 0);

  modulate(texture(213, 1.6, gain(forest, .28), 0), .104, 89);
  const leaves = gain(forest, .042);
  modulate(leaves.gain, .127, .026);
  modulate(texture(820, 1.2, leaves, 0), .057, 335);
  texture(3400, .75, gain(rain, .061), 0);
  texture(670, .65, gain(rain, .15), 0);
  modulate(texture(945, 1, gain(water, .16), 0), .63, 320);
  modulate(texture(155, 2.2, gain(mill, .41), 0), .17, 19);
  texture(485, 1.2, gain(mill, .085), 0);
  modulate(texture(255, 1, gain(crusher, .55), 0), 1.3, 155);
  modulate(texture(1050, 2, gain(saw, .28), 0), 16, 220);
  modulate(texture(330, .85, gain(drag, .53), 0), 8, 120);

  function motor(output: AudioNode, freq: number, volume: number, rate: number) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const level = gain(output, volume);
    modulate(level.gain, rate, volume * .48);
    osc.connect(level);
    osc.start();
  }
  motor(forest, 73.42, .012, .083);
  motor(forest, 110.13, .008, .13);
  motor(mill, 61, .024, .91);
  motor(mill, 122.4, .009, .23);
  motor(saw, 179, .052, 16);
  motor(crusher, 86, .056, 1.3);

  function environment(e: Environment, at = ctx.currentTime) {
    ambience.gain.setTargetAtTime(e.quiet ? .15 : 1, at, .22);
    forest.gain.setTargetAtTime(e.factory ? 0 : 1 - .42 * e.snow, at, .4);
    mill.gain.setTargetAtTime(e.factory ? 1 : 0, at, .35);
    reflections.gain.setTargetAtTime(e.factory ? .38 : .19, at, .3);
    rain.gain.setTargetAtTime(e.rain, at, .28);
    water.gain.setTargetAtTime(e.water, at, .17);
    crusher.gain.setTargetAtTime(e.crusher, at, .09);
    saw.gain.setTargetAtTime(e.saw, at, .08);
    position.pan.setTargetAtTime(e.pan, at, .08);
    drag.gain.setTargetAtTime(e.pushing ? 1 : 0, at, .035);
  }

  function contact(at: number, surface: Surface, strength: number) {
    const size = random(.86, 1.14);
    const hit = strength * random(.9, 1.06);
    // A dull heel impact followed by a lighter, slightly delayed toe.
    rustle(at, 204 * size, 68, .33, .88 * hit, .009, .78);
    tone(at, 122 * size, 45, .22, .113 * hit, .007);
    rustle(at + random(.03, .062), 760 * size, 260, .21, .32 * hit, .012);
    if (surface === 'earth') {
      rustle(at, 1050, 410, .35, .26 * hit, .019);
      for (let i = 0; i < 7; i++) {
        rustle(at + random(.006, .145), random(1200, 3800), 860, .055, .14 * hit);
      }
    } else if (surface === 'wood') {
      tone(at, 274 * size, 253 * size, .28, .118 * hit);
      tone(at, 557 * size, 549 * size, .17, .054 * hit);
      rustle(at, 1560, 370, .125, .29 * hit);
    } else {
      rustle(at, 2050 * size, 650, .13, .24 * hit);
      if (surface === 'steel') {
        // Unrelated partials give the plate a short metallic ring.
        tone(at, 381 * size, 380 * size, .62, .061 * hit);
        tone(at, 926 * size, 925 * size, .48, .032 * hit);
        tone(at + .012, 1585 * size, 1585 * size, .35, .018 * hit);
      }
    }
  }

  function bell(at: number, hz: number, level: number) {
    tone(at, hz, hz, 2.6, .079 * level, .024);
    tone(at, hz * 1.004, hz * 1.003, 2.1, .045 * level, .038);
    tone(at, hz * 2.01, hz * 2.01, 1.6, .032 * level, .009);
    tone(at, hz * 3.07, hz * 3.07, .62, .012 * level);
  }

  function play(cue: Cue, at = ctx.currentTime) {
    switch (cue.kind) {
      case 'step':
        contact(at, cue.surface, .32 + .32 * cue.strength);
        break;
      case 'land':
        contact(at, cue.surface, .63 + .68 * cue.strength);
        if (cue.strength > .75) rustle(at + .04, 115, 46, .58, .91);
        break;
      case 'jump':
        contact(at, cue.surface, .49);
        rustle(at, 1140, random(180, 390), .49, .37, .075, 1.22);
        rustle(at + .014, 240, 560, .47, .5, .095);
        break;
      case 'catch':
      case 'creak': {
        const pull = cue.kind === 'catch';
        if (pull) {
          rustle(at, 1400, 235, .29, .52);
          tone(at, 167, 78, .36, .15);
        }
        const pitch = random(.85, 1.2);
        for (let i = 0; i < 9; i++) {
          const t = at + .011 * i + .004 * i * i;
          const hz = (640 - 49 * i) * pitch;
          rustle(t, hz, 240, .14, pull ? .95 : .72, .005, 5);
          tone(t, hz, hz * .8, .089, .041);
        }
        break;
      }
      case 'release':
        rustle(at, 970, 3270, .25, .38);
        rustle(at, 360, 850, .53, .55, .09);
        break;
      case 'crack':
        rustle(at, 1450, 180, .19, .57, .002);
        for (let i = 0; i < 6; i++) rustle(at + i * .046, random(1200, 3800), 480, .13, .19);
        break;
      case 'collapse':
        rustle(at, 260, 63, .94, .9, .025);
        for (let i = 0; i < 8; i++) {
          rustle(at + random(0, .27), random(600, 2800), 125, .38, .28);
        }
        break;
      case 'snap':
        rustle(at, random(1800, 3200), 360, .105, .65, .002);
        tone(at, random(240, 400), 95, .115, .085);
        rustle(at + .028, 3350, 960, .21, .26);
        break;
      case 'clank':
        contact(at, 'steel', .8);
        rustle(at, 3650, 620, .12, .38);
        break;
      case 'warning':
        rustle(at, 3750, 1200, .09, .34);
        tone(at, 1080, 1072, .29, .055);
        tone(at, 1650, 1650, .18, .032);
        break;
      case 'retract':
        rustle(at, 1500, 180, .55, .49, .09, 2);
        contact(at + .34, 'steel', .59);
        break;
      case 'rise':
        rustle(at, 230, 2100, .29, .55, .06, 1.7);
        contact(at + .16, 'steel', 1.01);
        break;
      case 'switch':
        contact(at, 'steel', 1.18);
        rustle(at + .075, 2750, 530, .22, .55);
        tone(at + .085, 215, 63, .8, .12);
        rustle(at + .13, 1200, 120, 1.3, .35, .08);
        break;
      case 'checkpoint':
        rustle(at, 2600, 680, .5, .17);
        bell(at, 587.33, .8);
        bell(at + .16, 880, .58);
        break;
      case 'return':
        bell(at, 293.66, .74);
        rustle(at, 155, 1160, .8, .32, .14);
        break;
      case 'exit':
      case 'finish':
        bell(at, 293.66, 1);
        bell(at + .17, 440, .83);
        if (cue.kind === 'finish') {
          bell(at + .38, 659.25, .77);
          bell(at + .66, 880, .6);
          tone(at, 146.83, 146.83, 4, .09, .54);
        }
        break;
      case 'splash':
      case 'death':
        if (cue.kind === 'splash') {
          rustle(at, 230, 1170, .85, .94, .035);
          rustle(at + .06, 3100, 860, 1.3, .39, .09);
          for (let i = 0; i < 12; i++) {
            const hz = random(310, 1100);
            tone(at + random(.1, .65), hz, hz * 1.84, .115, .03);
          }
        } else {
          rustle(at, 1240, 135, .56, .63);
          rustle(at, 170, 50, 1.14, 1.3);
        }
        tone(at, 139, 38, 1.3, .19);
        tone(at + .05, 78, 33, 1.8, .13, .1);
        break;
      case 'thunder':
        rustle(at + .31, 119, 55, 3.5, 1.34, .08);
        rustle(at + .48, 440, 74, 1.8, .32, .04);
        rustle(at + .96, 98, 60, 3, 1, .19);
        break;
      case 'bird': {
        const hz = random(970, 1580);
        tone(at, hz, hz * 1.36, .23, .015, .047);
        tone(at + .19, hz * 1.23, hz * .8, .46, .017, .035);
        break;
      }
      case 'pipes': {
        const hz = random(168, 218);
        rustle(at, 670, 180, 1, .18);
        tone(at, hz, hz, 2.3, .035);
        tone(at + .075, hz * 2.57, hz * 2.57, 1.65, .017);
        break;
      }
    }
  }

  function audible(enabled: boolean, at = ctx.currentTime) {
    master.gain.setTargetAtTime(enabled ? .94 : 0, at, .012);
  }

  return { play, environment, audible };
}
