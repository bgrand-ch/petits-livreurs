import { describe, expect, it } from 'vitest';
import { stripStart } from '../../src/ui/strip';

/** The first item shown after each selection in turn, starting from an unscrolled row. */
function walk(selections: readonly number[], count: number, more = false): number[] {
  let first = 0;
  return selections.map((selected) => (first = stripStart(first, selected, count, 6, more)));
}

describe('stripStart', () => {
  it('keeps the row still until the highlight reaches the right edge, then scrolls by one', () => {
    expect(walk([0, 1, 2, 3, 4, 5, 6, 7, 8], 9)).toEqual([0, 0, 0, 0, 0, 0, 1, 2, 3]);
  });

  it('keeps the row still on the way back until the left edge', () => {
    expect(walk([8, 7, 6, 5, 4, 3, 2, 1, 0], 9)).toEqual([3, 3, 3, 3, 3, 3, 2, 1, 0]);
  });

  it('never scrolls a row that fits', () => {
    expect(walk([0, 3, 5], 6)).toEqual([0, 0, 0]);
    expect(walk([0, 1, 2], 4, true)).toEqual([0, 0, 0]);
  });

  it('shows the "?" once the last earned choice is picked', () => {
    // 8 earned choices, then the "?" (index 8).
    expect(walk([5, 6, 7, 6], 9, true)).toEqual([0, 1, 3, 3]);
  });

  it('shows a choice already far along when the row opens', () => {
    expect(walk([7], 12)).toEqual([2]);
  });
});
