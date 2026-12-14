// Level rendering (platforms, hazards, objects)

import {
  LevelData,
  Hazard,
  PushableObject,
  Switch,
  Checkpoint,
  GameState,
} from '../../../types/game';
import { COLORS } from '../../../game/constants';
import { renderSpikes } from './SpikeRenderer';
import { glow } from './EffectsRenderer';

export function renderLevel(
  ctx: CanvasRenderingContext2D,
  levelData: LevelData,
  gameState: GameState
): void {
  // Render hazards
  levelData.hazards.forEach((hazard) => {
    renderHazard(ctx, hazard, gameState.elapsed);
  });

  // Render pushable objects
  levelData.pushableObjects.forEach((obj) => {
    renderPushableObject(ctx, obj);
  });

  // Render switches
  levelData.switches.forEach((sw) => {
    renderSwitch(ctx, sw);
  });

  // Render checkpoints
  levelData.checkpoints.forEach((cp) => {
    renderCheckpoint(ctx, cp);
  });

  renderExitZone(ctx, levelData.exitZone, gameState.elapsed);

  // Render ropes
  levelData.ropes.forEach((rope) => {
    const player = gameState.player;
    const hand = player.attachedRopeId === rope.id
      ? { x: player.position.x + player.width / 2, y: player.position.y + 6 }
      : undefined;
    renderRope(ctx, rope, hand);
  });
}

function renderHazard(ctx: CanvasRenderingContext2D, hazard: Hazard, elapsed: number): void {
  if (!hazard.isActive) {
    ctx.globalAlpha = 0.3;
  }

  ctx.fillStyle = COLORS.hazard;

  switch (hazard.type) {
    case 'spike':
      renderSpikes(ctx, hazard, elapsed);
      break;

    case 'saw': {
      // Rotating saw blade
      const sawRadius = hazard.width / 2;
      const sawX = hazard.x + sawRadius;
      const sawY = hazard.y + sawRadius;
      const rotation = ((hazard.animationPhase || 0) + (hazard.isActive ? elapsed * 5 : 0)) % (Math.PI * 2);

      ctx.save();
      ctx.translate(sawX, sawY);
      ctx.rotate(rotation);

      // Saw blade teeth
      ctx.beginPath();
      const teeth = 12;
      for (let i = 0; i < teeth; i++) {
        const angle = (i / teeth) * Math.PI * 2;
        const innerRadius = sawRadius * 0.6;
        const outerRadius = sawRadius;

        if (i === 0) {
          ctx.moveTo(Math.cos(angle) * outerRadius, Math.sin(angle) * outerRadius);
        } else {
          ctx.lineTo(Math.cos(angle) * outerRadius, Math.sin(angle) * outerRadius);
        }

        const midAngle = ((i + 0.5) / teeth) * Math.PI * 2;
        ctx.lineTo(Math.cos(midAngle) * innerRadius, Math.sin(midAngle) * innerRadius);
      }
      ctx.closePath();
      ctx.fill();

      // Center hole
      ctx.fillStyle = COLORS.background;
      ctx.beginPath();
      ctx.arc(0, 0, sawRadius * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      break;
    }

    case 'bearTrap': {
      // Bear trap jaws
      const trapOpen = hazard.isActive;
      const jawAngle = trapOpen ? 0.8 : 0;

      ctx.save();
      ctx.translate(hazard.x + hazard.width / 2, hazard.y + hazard.height);

      // Base
      ctx.fillRect(-hazard.width / 2, -5, hazard.width, 5);

      // Left jaw
      ctx.save();
      ctx.rotate(-jawAngle);
      ctx.beginPath();
      ctx.moveTo(-hazard.width / 2, 0);
      ctx.lineTo(-hazard.width / 2, -hazard.height);
      ctx.lineTo(-hazard.width / 4, -hazard.height * 0.7);
      ctx.lineTo(0, -hazard.height);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Right jaw
      ctx.save();
      ctx.rotate(jawAngle);
      ctx.beginPath();
      ctx.moveTo(hazard.width / 2, 0);
      ctx.lineTo(hazard.width / 2, -hazard.height);
      ctx.lineTo(hazard.width / 4, -hazard.height * 0.7);
      ctx.lineTo(0, -hazard.height);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
      break;
    }

    case 'crusher': {
      ctx.fillRect(hazard.x + 28, -150, hazard.width - 56, hazard.y + 185);
      ctx.fillRect(hazard.x + 19, hazard.y - 15, hazard.width - 38, 20);
      // Industrial crusher
      const crushPhase = ((hazard.animationPhase || 0) + elapsed) % 2;
      const crushOffset = crushPhase < 1 ? crushPhase * 150 : (2 - crushPhase) * 150;

      ctx.fillRect(hazard.x + 18, hazard.y, hazard.width - 36, crushOffset + 6);
      ctx.fillRect(hazard.x, hazard.y + crushOffset, hazard.width, hazard.height - crushOffset);
      ctx.fillStyle = '#333';
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(hazard.x + i * 15 + 7, hazard.y + hazard.height - 14, 7, 9);
      }
      ctx.fillStyle = '#030303';

      // Crusher spikes
      const crusherSpikes = 3;
      const crusherSpikeWidth = hazard.width / crusherSpikes;
      for (let i = 0; i < crusherSpikes; i++) {
        ctx.beginPath();
        ctx.moveTo(hazard.x + i * crusherSpikeWidth, hazard.y + hazard.height);
        ctx.lineTo(hazard.x + i * crusherSpikeWidth + crusherSpikeWidth / 2, hazard.y + hazard.height + 20);
        ctx.lineTo(hazard.x + (i + 1) * crusherSpikeWidth, hazard.y + hazard.height);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
  }

  ctx.globalAlpha = 1;
}

function renderPushableObject(ctx: CanvasRenderingContext2D, obj: PushableObject): void {
  ctx.fillStyle = COLORS.platform;

  switch (obj.type) {
    case 'box': {
      ctx.save();
      ctx.translate(obj.x, obj.y);
      const { width, height } = obj;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#202020';
      ctx.fillRect(4, 4, width - 8, height - 8);
      ctx.fillStyle = '#0b0b0b';
      for (let i = 6; i < width - 6; i += 8) ctx.fillRect(i, 5, 7, height - 10);
      ctx.strokeStyle = '#2c2c2c';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(5, height - 5);
      ctx.lineTo(width - 5, 5);
      ctx.stroke();
      ctx.fillStyle = '#787878';
      for (const x of [3, width - 4]) for (const y of [3, height - 4]) ctx.fillRect(x, y, 1.5, 1.5);
      ctx.restore();
      break;
    }
    case 'boulder': {
      ctx.save();
      ctx.translate(obj.x + obj.width / 2, obj.y + obj.height / 2);
      ctx.scale(obj.width / 60, obj.height / 60);
      ctx.rotate(obj.x / 30);
      ctx.fill(new Path2D('M-30 1 L-26 -15 L-14 -26 L2 -30 L15 -26 L27 -13 L30 4 L23 20 L6 30 L-12 27 L-26 15 Z'));
      ctx.fillStyle = '#181818';
      ctx.fill(new Path2D('M-28 1 L-24 -14 L-11 -24 L4 -28 L-13 -16 L-18 -6 Z'));
      ctx.restore();
      break;
    }
    case 'log': {
      // Horizontal log
      ctx.beginPath();
      ctx.ellipse(
        obj.x + obj.width / 2,
        obj.y + obj.height / 2,
        obj.width / 2,
        obj.height / 2,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Add rings
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(obj.x + obj.width / 2, obj.y + obj.height / 2, obj.width * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(obj.x + obj.width / 2, obj.y + obj.height / 2, obj.width * 0.15, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }
}

function renderSwitch(ctx: CanvasRenderingContext2D, sw: Switch): void {
  ctx.fillStyle = sw.isActivated ? COLORS.highlight : COLORS.platform;

  switch (sw.type) {
    case 'lever': {
      // Base
      ctx.fillRect(sw.x, sw.y + sw.height * 0.6, sw.width, sw.height * 0.4);

      // Lever arm
      ctx.save();
      ctx.translate(sw.x + sw.width / 2, sw.y + sw.height * 0.6);
      ctx.rotate(sw.isActivated ? 0.5 : -0.5);
      ctx.fillRect(-3, -sw.height * 0.8, 6, sw.height * 0.8);
      ctx.beginPath();
      ctx.arc(0, -sw.height * 0.8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'button': {
      // Button housing
      ctx.fillRect(sw.x, sw.y, sw.width, sw.height);

      // Button top
      const buttonDepth = sw.isActivated ? sw.height * 0.8 : sw.height * 0.4;
      ctx.fillStyle = sw.isActivated ? COLORS.accent : COLORS.highlight;
      ctx.fillRect(sw.x + 5, sw.y + buttonDepth, sw.width - 10, sw.height - buttonDepth);
      break;
    }

    case 'pressurePlate': {
      // Pressure plate
      const plateOffset = sw.isActivated ? 5 : 0;
      ctx.fillRect(sw.x, sw.y + plateOffset, sw.width, sw.height);
      if (sw.id === 'sluice-plate') {
        const lit = sw.isActivated;
        ctx.fillStyle = lit ? '#fff' : '#aaa';
        for (let i = 5; i < sw.width; i += 10) ctx.fillRect(sw.x + i, sw.y + plateOffset + 1, 5, 2);
        if (lit) {
          ctx.strokeStyle = '#ddd';
          ctx.lineWidth = 1.6;
          ctx.stroke(new Path2D('M2004 572 V592 H2145 V572'));
          glow(ctx, 2145, 573, 28, .8);
        }
      }
      break;
    }
  }
}

function renderCheckpoint(ctx: CanvasRenderingContext2D, cp: Checkpoint) {
  ctx.save();
  ctx.translate(cp.x + cp.width / 2, cp.y + cp.height);
  ctx.fillStyle = '#161616';
  ctx.fill(new Path2D('M-12 2 L-9 -69 L-6 -71 L-6 -66 L15 -67 L15 -64 L-6 -62 L-7 0 Z'));
  ctx.fillRect(8, -66, 1.5, 11);
  ctx.translate(9, -47);
  ctx.fill(new Path2D('M-8 -6 L-2 -10 L2 -10 L8 -6 L6 -5 L5 6 L7 8 H-7 L-5 6 L-6 -5 Z'));
  ctx.fillStyle = cp.isActivated ? '#fff' : '#888';
  ctx.fillRect(-3.5, -4, 7, 9);
  if (cp.isActivated) {
    glow(ctx, 0, 0, 64, .8);
    glow(ctx, 0, 0, 18, .8);
  }
  ctx.restore();
}

function renderExitZone(ctx: CanvasRenderingContext2D, exit: LevelData['exitZone'], elapsed: number) {
  ctx.save();
  ctx.translate(exit.x + exit.width * .5, exit.y + exit.height);
  ctx.fillStyle = '#090909';
  ctx.fillRect(-31, -92, 62, 92);
  ctx.fillRect(-36, -94, 72, 7);
  ctx.fillStyle = '#eee';
  ctx.fillRect(-22, -81, 44, 81);
  glow(ctx, 0, -40, 91, .71 + .09 * Math.sin(elapsed * 3));
  ctx.restore();
}

function renderRope(
  ctx: CanvasRenderingContext2D,
  rope: { anchorX: number; anchorY: number; length: number; angle: number },
  hand?: { x: number; y: number }
): void {
  ctx.strokeStyle = COLORS.platform;

  const endX = hand?.x ?? rope.anchorX + Math.sin(rope.angle) * rope.length;
  const endY = hand?.y ?? rope.anchorY + Math.cos(rope.angle) * rope.length;

  // Draw rope segments for more realistic look
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';

  // Draw rope as multiple segments with slight sway
  ctx.beginPath();
  ctx.moveTo(rope.anchorX, rope.anchorY);

  // Draw rope with gentle curve based on angle
  const segments = 8;
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const segX = rope.anchorX + (endX - rope.anchorX) * t;
    const segY = rope.anchorY + (endY - rope.anchorY) * t;
    // Add slight sway perpendicular to rope direction
    const sway = Math.sin(t * Math.PI) * 3 * Math.cos(rope.angle);
    ctx.lineTo(segX + sway, segY);
  }
  ctx.stroke();

  // Anchor point - metal bracket
  ctx.fillStyle = COLORS.platform;
  ctx.beginPath();
  ctx.arc(rope.anchorX, rope.anchorY, 8, 0, Math.PI * 2);
  ctx.fill();

  // Inner anchor detail
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath();
  ctx.arc(rope.anchorX, rope.anchorY, 4, 0, Math.PI * 2);
  ctx.fill();

  // End knot (only show if player not attached)
  if (!hand) {
    ctx.fillStyle = COLORS.platform;
    ctx.beginPath();
    ctx.arc(endX, endY, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}
