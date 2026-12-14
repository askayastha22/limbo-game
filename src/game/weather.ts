import type { LevelData } from '../types/game';

// Share the same phase and fade with the renderer, sound and water simulation.
const cycle = ['sunny', 'rain', 'snow'] as const;

export function weatherAt(elapsed: number, theme: LevelData['theme']) {
  if (theme === 'viaduct') return { type: 'rain' as const, intensity: .68 + .18 * Math.sin(elapsed * .24) };
  const phase = elapsed / 48;
  const part = phase - Math.floor(phase);
  const type = theme === 'factory' ? 'indoor' as const : cycle[Math.floor(phase) % cycle.length];
  const intensity = Math.min(1, Math.min(part, 1 - part) * 9);
  return { type, intensity };
}
