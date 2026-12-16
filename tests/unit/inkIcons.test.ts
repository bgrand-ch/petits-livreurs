import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ARROW_KEYS_ICON, COLOUR_TAB_ICON, GAMEPAD_ICON, GAMEPAD_LOST_ICON, MASCOT_TAB_ICON } from '../../src/art/icons';
import { PALETTE } from '../../src/config/palette';

it('draws the flat pictures in the same ink as the texts', () => {
  expect(readFileSync('src/ui/styles.css', 'utf8')).toContain(`--ink: ${PALETTE.uiInk};`);
  const files = [GAMEPAD_ICON, GAMEPAD_LOST_ICON, ARROW_KEYS_ICON].map((path) => readFileSync(`assets${path}`, 'utf8'));
  for (const svg of [...files, COLOUR_TAB_ICON, MASCOT_TAB_ICON]) {
    for (const [, colour] of svg.matchAll(/fill="(#[^"]+)"/g)) expect(colour).toBe(PALETTE.uiInk);
  }
});
