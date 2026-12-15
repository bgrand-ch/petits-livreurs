import { INPUT, STANDARD_GAMEPAD_MAPPING, type GamepadMapping } from '../config/input';
import { BUTTONS, emptyButtons, type InputSource, type PadState } from './InputActions';

/** Subset of the `Gamepad` interface actually used (makes test doubles trivial). */
export type PadLike = Pick<Gamepad, 'id' | 'connected' | 'axes'> & {
  readonly buttons: readonly Pick<GamepadButton, 'pressed' | 'value'>[];
};

export type GamepadProvider = () => readonly (PadLike | null)[];

const browserGamepads: GamepadProvider = () =>
  typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];

/** Dead zone with rescaling, so the value does not jump when leaving the zone. */
export function applyDeadzone(value: number, deadzone: number): number {
  const magnitude = Math.abs(value);
  if (magnitude < deadzone) return 0;
  return (Math.sign(value) * (magnitude - deadzone)) / (1 - deadzone);
}

/**
 * Reads every connected gamepad and merges them (GDD §9.2, appendix A9: playing together).
 * Hot plugging and unplugging are handled naturally: the list is read again every frame.
 */
export class GamepadManager implements InputSource {
  private active: string | null = null;
  private count = 0;

  constructor(
    private readonly getPads: GamepadProvider = browserGamepads,
    private readonly mapping: GamepadMapping = STANDARD_GAMEPAD_MAPPING,
  ) {}

  /** Number of gamepads connected at the last read. */
  get connectedCount(): number {
    return this.count;
  }

  /** Id of the gamepad that was used last (active device). */
  get activeDevice(): string | null {
    return this.active;
  }

  read(): PadState {
    const buttons = emptyButtons();
    let stickX = 0;
    let count = 0;

    for (const pad of this.getPads()) {
      if (!pad || !pad.connected) continue;
      count += 1;
      let padHasInput = false;

      for (const button of BUTTONS) {
        if (this.mapping.buttons[button].some((index) => isDown(pad, index))) {
          buttons[button] = true;
          padHasInput = true;
        }
      }

      // The stick pushed clearly up or down acts as ↑ or ↓ (screen y grows downwards).
      const vertical = pad.axes[this.mapping.verticalAxis] ?? 0;
      if (vertical < -INPUT.stickAsDpadThreshold) buttons.up = padHasInput = true;
      if (vertical > INPUT.stickAsDpadThreshold) buttons.down = padHasInput = true;

      const axis = applyDeadzone(pad.axes[this.mapping.steerAxis] ?? 0, INPUT.stickDeadzone);
      if (axis !== 0) padHasInput = true;
      if (Math.abs(axis) > Math.abs(stickX)) stickX = axis;

      if (padHasInput) this.active = pad.id;
    }

    this.count = count;
    if (count === 0) this.active = null;
    return { buttons, stickX };
  }
}

function isDown(pad: PadLike, index: number): boolean {
  const button = pad.buttons[index];
  return button !== undefined && (button.pressed || button.value > INPUT.buttonPressThreshold);
}
