import type { InputFrame } from '../../input/InputActions';
import type { DeliveryJournal } from './DeliveryJournal';
import { MenuSelection, type MenuAction } from './MenuSelection';
import { isEarned, type Sticker } from './stickers';

export type GarageRow = 'sticker' | 'colour';

/**
 * The decoration choices of the journal (GDD §15.3): a sticker for the vehicle roof (or none) and
 * a colour, among what the child has earned. ↑ ↓ pick the row, ← → the choice, which applies at
 * once (no confirmation step). A or B closes the journal. Pure: reads and writes the journal only.
 */
export class Garage {
  /** Roof sticker choices: none first, then the earned stickers in journal order. */
  readonly stickerOptions: readonly (string | null)[];
  readonly stickers: MenuSelection;
  readonly colours: MenuSelection;
  private activeRow: GarageRow = 'sticker';

  constructor(
    private readonly journal: DeliveryJournal,
    allStickers: readonly Sticker[],
  ) {
    this.stickerOptions = [null, ...allStickers.filter((sticker) => isEarned(sticker, journal)).map((sticker) => sticker.id)];
    this.stickers = new MenuSelection(this.stickerOptions.length, this.stickerOptions.length, Math.max(0, this.stickerOptions.indexOf(journal.roofSticker)));
    const unlocked = journal.unlockedColours;
    this.colours = new MenuSelection(unlocked.length, unlocked.length, unlocked.indexOf(journal.colour));
  }

  get row(): GarageRow {
    return this.activeRow;
  }

  /** Selection of the row in use. */
  get selection(): MenuSelection {
    return this.activeRow === 'sticker' ? this.stickers : this.colours;
  }

  update(dt: number, frame: InputFrame): MenuAction {
    const row: GarageRow | null = frame.pressed.up ? 'sticker' : frame.pressed.down ? 'colour' : null;
    if (row !== null && row !== this.activeRow) {
      this.activeRow = row;
      this.selection.resetIdle();
      return 'moved';
    }
    const action = this.selection.update(dt, frame);
    if (action === 'moved') {
      if (this.activeRow === 'sticker') this.journal.chooseRoofSticker(this.stickerOptions[this.stickers.index] ?? null);
      else this.journal.chooseColour(this.journal.unlockedColours[this.colours.index] ?? 0);
    }
    return action;
  }
}

/** The earned sticker on the vehicle roof, if any. */
export function roofStickerOf(journal: DeliveryJournal, allStickers: readonly Sticker[]): Sticker | null {
  const sticker = allStickers.find((candidate) => candidate.id === journal.roofSticker);
  return sticker && isEarned(sticker, journal) ? sticker : null;
}
