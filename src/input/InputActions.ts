/**
 * Virtual gamepad shared by every input source (gamepads, fallback keyboard).
 * A button's meaning depends on the game context (A = accelerate while driving, confirm in a menu),
 * as specified in GDD §9.3.
 */
export const BUTTONS = ['a', 'b', 'x', 'y', 'start', 'up', 'down', 'left', 'right'] as const;

export type Button = (typeof BUTTONS)[number];

export type ButtonStates = Record<Button, boolean>;

/** Raw state read from one source at a given instant. */
export interface PadState {
  readonly buttons: ButtonStates;
  /** Horizontal stick axis after the dead zone, from −1 (left) to 1 (right). */
  readonly stickX: number;
}

/** An interchangeable input source (Liskov substitution). */
export interface InputSource {
  read(): PadState;
}

/** Input for one frame, ready to be interpreted by the game. */
export interface InputFrame {
  /** Buttons currently held. */
  readonly held: ButtonStates;
  /** Buttons that were just pressed (rising edge): a long press only counts once. */
  readonly pressed: ButtonStates;
  /** Combined stick + D-pad steering, from −1 (left) to 1 (right). */
  readonly steer: number;
}

export function emptyButtons(): ButtonStates {
  return { a: false, b: false, x: false, y: false, start: false, up: false, down: false, left: false, right: false };
}

export const NEUTRAL_FRAME: InputFrame = Object.freeze({
  held: Object.freeze(emptyButtons()),
  pressed: Object.freeze(emptyButtons()),
  steer: 0,
});

/** Same frame without rising edges (once a simulation step has consumed them). */
export function withoutPresses(frame: InputFrame): InputFrame {
  return { held: frame.held, pressed: emptyButtons(), steer: frame.steer };
}

/** Latest held state, keeping presses not consumed yet (a press is never lost between steps). */
export function keepPresses(latest: InputFrame, unconsumed: InputFrame): InputFrame {
  const pressed = { ...latest.pressed };
  for (const button of BUTTONS) pressed[button] ||= unconsumed.pressed[button];
  return { held: latest.held, pressed, steer: latest.steer };
}
