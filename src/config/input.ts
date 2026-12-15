import type { Button } from '../input/InputActions';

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
    x: [2],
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

/** Fallback keyboard, for development and tests only (GDD §9.1). */
export const KEYBOARD_MAPPING: Readonly<Record<Button, readonly string[]>> = {
  a: ['Space', 'Enter'],
  b: ['ShiftLeft', 'ShiftRight', 'Backspace'],
  x: ['KeyH'],
  y: ['KeyY'],
  start: ['Escape', 'KeyP'],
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
