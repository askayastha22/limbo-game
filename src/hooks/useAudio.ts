import { levels } from '../levels';
import { useEffect, useRef } from 'react';
import { getCurrentWeather, triggerLightning } from '../components/game/renderers/EffectsRenderer';
import { createSound } from '../game/sound';
import { nearbySounds, soundEvents } from '../game/soundEvents';
import type { GameState } from '../types/game';

interface Session {
  ctx: AudioContext;
  sound: ReturnType<typeof createSound>;
  previous: GameState | null;
  nextMix: number;
  nextAccent: number;
}

export function useAudio(game: GameState, home: boolean, muted: boolean) {
  const session = useRef<Session | null>(null);

  // Start/resume in the actual click or key handler, while the browser
  // still considers this a user gesture (particularly on mobile).
  function unlock() {
    if (muted || !window.AudioContext) return;
    if (!session.current) {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      const sound = createSound(ctx);
      sound.audible(true);
      session.current = { ctx, sound, previous: null, nextMix: 0, nextAccent: 4 };
    }
    const { ctx } = session.current;
    if (ctx.state !== 'running') void ctx.resume();
  }

  const finished = !game.isPlaying && game.currentLevel === levels.length - 1;
  useEffect(() => {
    function close() {
      const active = session.current;
      session.current = null;
      if (active) void active.ctx.close();
    }
    if (home) close();
    // Let the final chord decay before releasing the looping sources.
    const timer = finished ? window.setTimeout(close, 4100) : undefined;
    return () => window.clearTimeout(timer);
  }, [home, finished]);

  useEffect(() => () => {
    if (session.current) void session.current.ctx.close();
    session.current = null;
  }, []);

  useEffect(() => {
    session.current?.sound.audible(!home && !muted && !game.isPaused);
  }, [home, muted, game.isPaused, game.currentLevel]);

  useEffect(() => {
    const active = session.current;
    if (!active || home) return;
    const { previous, sound } = active;
    active.previous = game;
    if (game.isPaused || muted) return;
    if (previous) {
      for (const cue of soundEvents(previous, game)) sound.play(cue);
    }

    const factory = game.levelData.theme === 'factory';
    const quiet = game.player.isDead || !game.isPlaying;
    if (previous?.currentLevel !== game.currentLevel || game.elapsed < previous.elapsed) {
      active.nextAccent = game.elapsed + 4;
      active.nextMix = 0;
    }
    if (game.elapsed < active.nextMix && !quiet && !previous?.player.isDead) return;
    active.nextMix = game.elapsed + .065;
    const { type, intensity } = getCurrentWeather();
    sound.environment({
      ...nearbySounds(game), factory, quiet,
      rain: type === 'rain' ? intensity : 0,
      snow: type === 'snow' ? intensity : 0,
    });
    if (!quiet && game.elapsed >= active.nextAccent) {
      active.nextAccent = game.elapsed + 6 + Math.random() * 9;
      if (factory) sound.play({ kind: 'pipes' });
      else if (type === 'sunny') sound.play({ kind: 'bird' });
      else if (type === 'rain' && intensity > .6) {
        triggerLightning();
        sound.play({ kind: 'thunder' });
      }
    }
  }, [game, home, muted]);

  return unlock;
}
