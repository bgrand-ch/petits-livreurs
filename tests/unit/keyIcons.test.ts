import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { keyIcon } from '../../src/art/icons';
import { BUTTONS } from '../../src/input/InputActions';

it('has a picture for every key of every device', () => {
  for (const device of ['xbox', 'playstation', 'nintendo', 'keyboard'] as const) {
    for (const button of BUTTONS) expect(existsSync(`assets${keyIcon(device, button)}`), `${device} ${button}`).toBe(true);
  }
});
