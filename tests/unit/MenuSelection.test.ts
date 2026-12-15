import { describe, expect, it } from 'vitest';
import { MenuSelection } from '../../src/game/progression/MenuSelection';
import { NEUTRAL_FRAME } from '../../src/input/InputActions';
import { STEP, frame } from './helpers';

describe('MenuSelection', () => {
  it('starts on the given item and stays within bounds', () => {
    const selection = new MenuSelection(2);
    expect(selection.index).toBe(0);
    expect(selection.move(-1)).toBe(false);
    expect(selection.move(1)).toBe(true);
    expect(selection.move(1)).toBe(false);
    expect(selection.index).toBe(1);
    expect(new MenuSelection(3, 3, 9).index).toBe(2);
  });

  it('moves with left / right, confirms with A and goes back with B', () => {
    const selection = new MenuSelection(2);
    expect(selection.update(STEP, frame({ pressed: ['right'] }))).toBe('moved');
    expect(selection.update(STEP, frame({ pressed: ['right'] }))).toBeNull();
    expect(selection.update(STEP, frame({ pressed: ['a'] }))).toBe('confirm');
    expect(selection.update(STEP, frame({ pressed: ['b'] }))).toBe('back');
    expect(selection.index).toBe(1);
  });

  it('moves by whole rows with up / down in a grid (village map: 6 missions, then the journal)', () => {
    const selection = new MenuSelection(7, 3);
    selection.update(STEP, frame({ pressed: ['down'] }));
    expect(selection.index).toBe(3);
    selection.update(STEP, frame({ pressed: ['right'] }));
    selection.update(STEP, frame({ pressed: ['down'] }));
    expect(selection.index).toBe(6); // The journal card, below the missions.
    selection.update(STEP, frame({ pressed: ['up'] }));
    expect(selection.index).toBe(3);
    selection.update(STEP, frame({ pressed: ['up'] }));
    selection.update(STEP, frame({ pressed: ['up'] }));
    expect(selection.index).toBe(0);
  });

  it('shows the idle hint after a quiet while, and forgets it on any press or select', () => {
    const selection = new MenuSelection(2, 2, 0, 8);
    for (let t = 0; t < 8.1; t += STEP) selection.update(STEP, NEUTRAL_FRAME);
    expect(selection.idleHint).toBe(true);
    selection.update(STEP, frame({ pressed: ['left'] }));
    expect(selection.idleHint).toBe(false);
    for (let t = 0; t < 8.1; t += STEP) selection.update(STEP, NEUTRAL_FRAME);
    selection.select(1);
    expect(selection.idleHint).toBe(false);
    expect(selection.index).toBe(1);
  });

  it('refuses an empty menu', () => {
    expect(() => new MenuSelection(0)).toThrow();
  });
});
