import { useCallback, useEffect, useState } from 'react';
import { GameCanvas } from './GameCanvas';
import { GameUI } from '../ui/GameUI';
import { useInput } from '../../hooks/useInput';
import { useGameLoop } from '../../hooks/useGameLoop';
import { useAudio } from '../../hooks/useAudio';
import { levels } from '../../levels';
import { retry, start, step } from '../../game/step';
import type { GameState, InputState } from '../../types/game';

function CrossingHint({ game }: { game: GameState }) {
  const { levelData, player } = game;
  if (levelData.theme !== 'viaduct') return null;
  const x = player.position.x;
  const box = levelData.pushableObjects[0];
  const rope = levelData.ropes[0];
  const push = x > box.x - 140 && x < box.x && !levelData.switches[0].isActivated;
  const swing = x > rope.anchorX - 300 && x < rope.anchorX + 160 && !player.ropeGrabCooldown;
  if (!push && !swing && !player.isOnRope) return null;
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const key = player.isOnRope ? (touch ? '↑' : 'Space') : (touch ? 'Grab' : 'E');
  const label = push ? 'Push' : player.isOnRope ? 'Jump off' : 'Grab rope';
  return <div className="crossing-hint"><kbd>{key}</kbd>{label}</div>;
}

export function Game() {
  const [game, setGame] = useState(() => start(0));
  const [home, setHome] = useState(true);
  const [muted, setMuted] = useState(false);
  const { player, currentLevel, isPaused, isPlaying, levelData } = game;
  const ended = !isPlaying && currentLevel === levels.length - 1;
  const mode = home ? 'start' : ended ? 'complete' : isPaused ? 'pause' : player.isDead ? 'death' : null;
  const input = useInput(!mode && isPlaying);
  const unlockAudio = useAudio(game, home, muted);

  function resume() {
    unlockAudio();
    setGame(prev => ({ ...prev, isPaused: false }));
  }
  function play(chapter: number) {
    unlockAudio();
    setGame(start(chapter));
    setHome(false);
  }
  function restart() {
    unlockAudio();
    setGame(retry);
  }
  const pause = useCallback(() => setGame(prev => ({ ...prev, isPaused: true })), []);
  useEffect(() => {
    if (mode || !isPlaying) return;
    const key = (event: KeyboardEvent) => {
      if (event.code === 'Escape' && !event.repeat) pause();
    };
    window.addEventListener('keydown', key);
    window.addEventListener('blur', pause);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('blur', pause);
    };
  }, [mode, isPlaying, pause]);

  useEffect(() => {
    if (isPlaying || ended || home) return;
    const timer = setTimeout(() => setGame(start(currentLevel + 1)), 450);
    return () => clearTimeout(timer);
  }, [currentLevel, ended, home, isPlaying]);

  useGameLoop(dt => {
    const keys = input.read();
    setGame(prev => step(prev, keys, dt));
  }, !home && isPlaying && !isPaused && player.deathTime < 1.6);

  function touchKey(key: keyof InputState, label: string) {
    return <button aria-label={key} onPointerDown={e => {
      e.currentTarget.setPointerCapture(e.pointerId);
      input.touch(key, true);
    }} onLostPointerCapture={() => input.touch(key, false)}>{label}</button>;
  }

  return (
    <>
      {!home && !ended && <GameCanvas key={currentLevel} gameState={game} levelData={levelData} />}
      {!mode && isPlaying && <CrossingHint game={game} />}
      {mode ? (
        <GameUI key={mode} mode={mode} chapter={currentLevel} deaths={game.deathCount} muted={muted}
          onPlay={play} onRestart={restart} onResume={resume}
          onHome={() => setHome(true)} onMute={() => setMuted(!muted)} />
      ) : (
        <div className="touch">
          <button className="pause-key" aria-label="Pause" onClick={pause}>Ⅱ</button>
          {touchKey('left', '←')}{touchKey('right', '→')}
          <span />
          {touchKey('action', 'Grab')}{touchKey('jump', '↑')}
        </div>
      )}
    </>
  );
}
