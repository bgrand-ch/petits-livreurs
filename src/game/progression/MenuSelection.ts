import { GAMEPLAY } from '../../config/gameplay';
import type { InputFrame } from '../../input/InputActions';

export type MenuAction = 'moved' | 'confirm' | 'back' | null;

/**
 * Selection in a menu laid out as a grid, row by row (village map, level choice, colours).
 * Left / right move by one, up / down by one row. Pure and bounded: moving past an edge simply
 * stays on the first / last item (GDD §7.2, §9.3).
 */
export class MenuSelection {
  private current: number;
  private idleTime = 0;

  constructor(
    private readonly count: number,
    private readonly columns: number = count,
    start = 0,
    private readonly idleHintDelay: number = GAMEPLAY.idleHintDelay,
  ) {
    if (count < 1) throw new Error('MenuSelection needs at least one item');
    if (columns < 1) throw new Error('MenuSelection needs at least one column');
    this.current = clamp(start, 0, count - 1);
  }

  get index(): number {
    return this.current;
  }

  /** True when the child has not acted for a while: the selected item pulses (appendix A5). */
  get idleHint(): boolean {
    return this.idleTime >= this.idleHintDelay;
  }

  /** Moves the selection by `delta` items; returns true if it changed. */
  move(delta: number): boolean {
    const next = clamp(this.current + delta, 0, this.count - 1);
    const changed = next !== this.current;
    this.current = next;
    return changed;
  }

  /** Puts the selection on `index` (bounded), e.g. back to the last level chosen. */
  select(index: number): void {
    this.current = clamp(index, 0, this.count - 1);
    this.idleTime = 0;
  }

  /** One menu step. Returns what happened, for the caller's sounds and screen changes. */
  update(dt: number, frame: InputFrame): MenuAction {
    const acted = Object.values(frame.pressed).some(Boolean);
    this.idleTime = acted ? 0 : this.idleTime + dt;
    if (frame.pressed.a) return 'confirm';
    if (frame.pressed.b) return 'back';
    const delta =
      (frame.pressed.right ? 1 : 0) - (frame.pressed.left ? 1 : 0) + ((frame.pressed.down ? 1 : 0) - (frame.pressed.up ? 1 : 0)) * this.columns;
    if (delta === 0) return null;
    return this.move(delta) ? 'moved' : null;
  }

  /** Back on this menu: the idle hint starts again from zero. */
  resetIdle(): void {
    this.idleTime = 0;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
