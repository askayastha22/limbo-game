import type { Pool } from '../game/water';

export interface Vector2D {
  x: number;
  y: number;
}

export interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Player {
  position: Vector2D;
  velocity: Vector2D;
  width: number;
  height: number;
  isGrounded: boolean;
  isJumping: boolean;
  isDead: boolean;
  inWater: boolean;
  spikeHit?: SpikeBed['material'];
  isGrabbing: boolean;
  isOnRope: boolean;
  attachedRopeId: string | null;
  ropeGrabCooldown: number;
  facingRight: boolean;
  animationState: PlayerAnimationState;
  jumpGrace: number;
  jumpBuffer: number;
  jumpHeld: boolean;
  stride: number;
  landingTime: number;
  landingSpeed: number;
  deathTime: number;
}

export type PlayerAnimationState =
  | 'idle'
  | 'walking'
  | 'running'
  | 'jumping'
  | 'falling'
  | 'grabbing'
  | 'pushing'
  | 'swinging'
  | 'dying';

export interface Platform {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'solid' | 'one-way' | 'moving' | 'crumbling';
  crumbleAge?: number;
  movingConfig?: {
    startX: number;
    endX: number;
    startY: number;
    endY: number;
    speed: number;
    currentDirection: 1 | -1;
  };
}

interface HazardBase extends Rectangle {
  id: string;
  isActive: boolean;
  animationPhase?: number;
}

export interface SpikePoint {
  x: number;
  tipX: number;
  height: number;
  halfWidth: number;
  pressedAt?: number;
}

export interface SpikeBed extends HazardBase {
  type: 'spike';
  material: 'thorn' | 'steel';
  points: SpikePoint[];
  cycling: boolean;
  lift: number;
  warning: number;
}

export type Hazard = SpikeBed | (HazardBase & { type: 'saw' | 'water' | 'bearTrap' | 'crusher' });

export interface PushableObject {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'box' | 'boulder' | 'log';
  velocity: Vector2D;
  isBeingPushed: boolean;
}

export interface Switch {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'lever' | 'button' | 'pressurePlate';
  isActivated: boolean;
  targetIds: string[];
}

export interface Rope {
  id: string;
  anchorX: number;
  anchorY: number;
  length: number;
  angle: number;
  angularVelocity: number;
}

export interface Checkpoint {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isActivated: boolean;
}

export interface LevelData {
  theme: 'forest' | 'factory' | 'viaduct';
  id: string;
  name: string;
  width: number;
  height: number;
  playerStart: Vector2D;
  platforms: Platform[];
  hazards: Hazard[];
  pushableObjects: PushableObject[];
  switches: Switch[];
  ropes: Rope[];
  checkpoints: Checkpoint[];
  exitZone: Rectangle;
  ambientEffects: AmbientEffect[];
}

export interface AmbientEffect {
  type: 'fog' | 'particles' | 'rain' | 'mist';
  intensity: number;
  config?: Record<string, unknown>;
}

export interface GameState {
  isPlaying: boolean;
  elapsed: number;
  isPaused: boolean;
  currentLevel: number;
  player: Player;
  camera: Camera;
  lastCheckpoint: Vector2D | null;
  deathCount: number;
  levelData: LevelData;
  pools: Pool[];
}

export interface Camera {
  x: number;
  y: number;
  zoom: number;
  shake: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jump: boolean;
  action: boolean;
}

export interface GameConfig {
  gravity: number;
  playerSpeed: number;
  playerJumpForce: number;
  maxFallSpeed: number;
}
