// Game constants and configuration

import { GameConfig } from '../types/game';

// Distances per 60 Hz simulation tick. A held jump rises about 142 units
// in 0.42 s, enough to climb the tallest 120-unit steps with some clearance.
export const GAME_CONFIG: GameConfig = {
  gravity: .44,
  playerSpeed: 4.2,
  playerJumpForce: 11.4,
  maxFallSpeed: 12,
};

export const PLAYER_WIDTH = 30;
export const PLAYER_HEIGHT = 50;

// Physics constants
export const GROUND_FRICTION = .72;
export const AIR_FRICTION = .91;
export const STEP_LENGTH = 54;
export const JUMP_GRACE_MS = 100;
export const JUMP_BUFFER_MS = 100;
export const PUSH_SPEED = 2;
export const CRUMBLE_SECONDS = .72;

// Rope physics constants (constraint-based swing)
export const ROPE_GRAB_DISTANCE = 60;
export const ROPE_SWING_ACCEL = 0.15;      // How fast player can pump the swing
export const ROPE_AIR_RESISTANCE = 0.99;   // Subtle damping per frame
export const ROPE_MAX_SWING_SPEED = 8;     // Cap on horizontal velocity while swinging

export const COLORS = {
  background: '#3a3a3a',
  platform: '#030303',
  hazard: '#030303',
  accent: '#1a1a1a',
  highlight: '#4a4a4a',
};

// Key bindings
export const KEY_BINDINGS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['ArrowUp', 'KeyW', 'Space'],
  action: ['KeyE', 'ShiftLeft', 'ShiftRight'],
};
