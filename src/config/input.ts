import type { Button } from '../input/InputActions';

/**
 * Gamepads grouped by what is printed on their buttons (user request): the letters of an Xbox pad
 * (also every unknown pad, the PC standard), the PlayStation shapes, and the Nintendo letters.
 */
export type PadFamily = 'xbox' | 'playstation' | 'nintendo';
/** What the child plays with: the UI and the voice show and name its own keys. */
export type Device = PadFamily | 'keyboard';

/**
 * How a pad's id tells its family: the maker's USB number (Chrome "Vendor: 054c", Firefox
 * "054c-…"), or its name. A pad that imitates an Xbox one (Steam Input, DS4Windows) is seen as Xbox.
 */
export const PAD_SIGNATURES: ReadonlyArray<readonly [PadFamily, RegExp]> = [
  ['playstation', /vendor: 0?54c|^0?54c-|playstation|dualshock|dualsense/i],
  ['nintendo', /vendor: 0?57e|^0?57e-|nintendo|joy-?con|switch pro/i],
];

/**
 * Reference mapping for a gamepad using the Gamepad API "standard" layout (GDD §9.3).
 * Remapping = passing another table to GamepadManager (no code change).
 */
export interface GamepadMapping {
  readonly buttons: Readonly<Record<Button, readonly number[]>>;
  /** Index of the left stick horizontal axis. */
  readonly steerAxis: number;
  /** Index of the left stick vertical axis: pushed up or down, it acts as ↑ or ↓ (speed, menus). */
  readonly verticalAxis: number;
}

export const STANDARD_GAMEPAD_MAPPING: GamepadMapping = {
  buttons: {
    a: [0],
    b: [1],
    y: [3],
    start: [9],
    up: [12],
    down: [13],
    left: [14],
    right: [15],
  },
  steerAxis: 0,
  verticalAxis: 1,
};

/** Nintendo pads print A on the right, B at the bottom: A stays "go", as the child reads it. */
const NINTENDO_GAMEPAD_MAPPING: GamepadMapping = {
  ...STANDARD_GAMEPAD_MAPPING,
  buttons: { ...STANDARD_GAMEPAD_MAPPING.buttons, a: [1], b: [0], y: [2] },
};

export const GAMEPAD_MAPPINGS: Readonly<Record<PadFamily, GamepadMapping>> = {
  xbox: STANDARD_GAMEPAD_MAPPING,
  playstation: STANDARD_GAMEPAD_MAPPING,
  nintendo: NINTENDO_GAMEPAD_MAPPING,
};

/**
 * The keyboard, a full way to play (GDD §9.1): the big keys a child tells apart without reading
 * (space bar, arrows, Backspace). C and P are for the parents and sit at the same place on
 * every layout (QWERTZ, AZERTY, QWERTY). The first key of each list is the one shown on screen.
 */
export const KEYBOARD_MAPPING: Readonly<Record<Button, readonly string[]>> = {
  a: ['Space'],
  b: ['Backspace'],
  y: ['KeyC'],
  start: ['KeyP', 'Escape'],
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
};

export const INPUT = {
  /** Stick dead zone (§9.2). */
  stickDeadzone: 0.25,
  /** Beyond this threshold the stick also acts as a D-pad arrow (menu navigation). */
  stickAsDpadThreshold: 0.6,
  /** An analog button counts as pressed above this value. */
  buttonPressThreshold: 0.5,
} as const;
