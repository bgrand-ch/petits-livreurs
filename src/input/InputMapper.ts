import { INPUT } from '../config/input';
import { BUTTONS, emptyButtons, type ButtonStates, type InputFrame, type InputSource } from './InputActions';

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/**
 * Merges every input source (logical OR) and detects rising edges once per frame.
 * - A long press only fires once (GDD §9.4: no accidental double confirmation).
 * - Opposite directions held together cancel out to a stable 0 (GDD §24.2).
 * - A pushed stick also acts as a D-pad arrow, so menus work with the stick too.
 */
export class InputMapper {
  private previous: ButtonStates = emptyButtons();

  constructor(private readonly sources: readonly InputSource[]) {}

  poll(): InputFrame {
    const held = emptyButtons();
    let stickX = 0;

    for (const source of this.sources) {
      const state = source.read();
      for (const button of BUTTONS) held[button] ||= state.buttons[button];
      if (Math.abs(state.stickX) > Math.abs(stickX)) stickX = state.stickX;
    }

    const dpadSteer = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    const steer = clamp(stickX + dpadSteer, -1, 1);

    if (stickX <= -INPUT.stickAsDpadThreshold) held.left = true;
    if (stickX >= INPUT.stickAsDpadThreshold) held.right = true;

    const pressed = emptyButtons();
    for (const button of BUTTONS) pressed[button] = held[button] && !this.previous[button];
    this.previous = held;

    return { held, pressed, steer };
  }
}
