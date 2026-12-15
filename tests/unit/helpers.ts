import { emptyButtons, type Button, type InputFrame } from '../../src/input/InputActions';

/** Builds an input frame: `held` buttons, `pressed` buttons (implicitly held too) and steering. */
export function frame(options: { held?: Button[]; pressed?: Button[]; steer?: number } = {}): InputFrame {
  const held = emptyButtons();
  const pressed = emptyButtons();
  for (const b of options.held ?? []) held[b] = true;
  for (const b of options.pressed ?? []) {
    held[b] = true;
    pressed[b] = true;
  }
  return { held, pressed, steer: options.steer ?? 0 };
}

export { seededRandom } from '../../src/game/util/random';

export const STEP = 1 / 60;
