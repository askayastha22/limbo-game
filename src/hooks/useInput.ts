import { useEffect, useRef } from 'react';
import type { InputState } from '../types/game';
import { KEY_BINDINGS } from '../game/constants';

export function useInput(active: boolean) {
  const pressed = useRef(new Set<string>());
  useEffect(() => {
    const keys = pressed.current;
    if (!active) return;
    const controls = Object.values(KEY_BINDINGS).flat();
    const down = (event: KeyboardEvent) => {
      if (!controls.includes(event.code) || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      if (!event.repeat) keys.add(event.code);
    };
    const up = (event: KeyboardEvent) => keys.delete(event.code);
    const reset = () => keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', reset);
    return () => {
      reset();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', reset);
    };
  }, [active]);

  function read(): InputState {
    const held = (key: keyof InputState) => KEY_BINDINGS[key].some(k => pressed.current.has(k));
    return { left: held('left'), right: held('right'), jump: held('jump'), action: held('action') };
  }

  function touch(key: keyof InputState, down: boolean) {
    const code = KEY_BINDINGS[key][0];
    if (down) pressed.current.add(code);
    else pressed.current.delete(code);
  }
  return { read, touch };
}
