import { useLayoutEffect, useRef } from 'react';
import type { GameState, LevelData } from '../../types/game';
import { clamp } from '../../utils/collision';
import { renderWater } from './renderers/WaterRenderer';
import { renderPlayer } from './renderers/PlayerRenderer';
import { renderLevel } from './renderers/LevelRenderer';
import { createTerrain, renderTerrain } from './renderers/Terrain';
import { levels } from '../../levels';
import { grain, motes, renderWeather, vignette } from './renderers/EffectsRenderer';
import { createScenery } from './renderers/Scenery';

interface GameCanvasProps {
  gameState: GameState;
  levelData: LevelData;
}

export function GameCanvas({ gameState, levelData }: GameCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scenery = useRef<ReturnType<typeof createScenery> | null>(null);
  const terrain = useRef<HTMLCanvasElement | null>(null);
  const chapter = gameState.currentLevel;
  const theme = levelData.theme;

  useLayoutEffect(() => {
    scenery.current = createScenery(theme, levelData.width);
    terrain.current = createTerrain(levels[chapter]);
    return () => { scenery.current = null; terrain.current = null; };
  }, [chapter, theme, levelData.width]);

  const { player } = gameState;
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d', { alpha: false })!;
    const { camera, elapsed } = gameState;
    const ratio = canvas.clientWidth / canvas.clientHeight;
    const height = clamp(945 / ratio, 528, 800);
    const width = height * ratio;
    const scale = Math.min(3, canvas.clientHeight * devicePixelRatio / height, 2560 / width);
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
    }
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    const shake = camera.shake * 7;
    const view = {
      width, height,
      x: clamp(camera.x - width / 2, -width * .15, levelData.width - width + width * .08) + shake * Math.sin(elapsed * 163),
      y: camera.y - height / 2 + shake * Math.sin(elapsed * 114),
    };
    scenery.current!.background(ctx, view, elapsed);
    renderWeather(ctx, width, height, elapsed, camera.x, theme);
    ctx.save();
    ctx.translate(-view.x, -view.y);
    renderTerrain(ctx, terrain.current!, levelData);
    renderLevel(ctx, levelData, gameState);
    ctx.save();
    if (player.inWater) {
      // The entry impulse quickly gives way to underwater drag.
      const coast = 6 * (1 - Math.exp(-10 * player.deathTime));
      ctx.translate(player.velocity.x * coast, player.velocity.y * coast + 26 * player.deathTime);
    }
    renderPlayer(ctx, player, elapsed);
    ctx.restore();
    for (const pool of gameState.pools) {
      if (pool.x + pool.width >= view.x && pool.x <= view.x + width && pool.y <= view.y + height + 90) {
        renderWater(ctx, pool, elapsed);
      }
    }
    ctx.restore();
    motes(ctx, width, height, elapsed, camera.x);
    scenery.current!.foreground(ctx, view);
    vignette(ctx, width, height);
    grain(ctx, elapsed);
  }, [gameState, levelData, player, theme]);
  return <canvas ref={ref} className="scene playfield" aria-label={levelData.name} />;
}
