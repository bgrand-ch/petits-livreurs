import type { InputFrame } from '../../input/InputActions';
import type { DeliveryJournal } from './DeliveryJournal';
import { MenuSelection, type MenuAction } from './MenuSelection';
import { ALBUM_IDS, type FriendId } from './friends';
import { isEarned, type Sticker } from './stickers';
import { KEEPERS, type ShopId } from '../catalog/catalog';
import { LETTER_ORDER } from './learning';

/** The garage's tabs: the vehicle's colour, the little mascot on its roof, the album of friends, my letters. */
export type GarageTab = 'colour' | 'mascot' | 'friends' | 'letters';
export const GARAGE_TABS: readonly GarageTab[] = ['colour', 'mascot', 'friends', 'letters'];

/**
 * The garage (GDD §15.3, §15.4; user feedback: "une seule chose à la fois"): up to four tabs, one
 * shown at a time. ↑ ↓ change the tab, ← → pick in it, and the choice applies at once to the big vehicle
 * shown above (no confirmation step). In the album, ← → pick a friend, shown big and heard.
 * Only what the child has earned is offered. A or B closes the garage. Pure: reads and writes the
 * journal only.
 */
export class Garage {
  /** Mascot choices: none first, then the earned stickers in journal order. */
  readonly stickerOptions: readonly (string | null)[];
  /** Colour choices: only the earned colours. */
  readonly colourOptions: readonly number[];
  /** The friends met so far, in album order: each can be looked at closely and heard. */
  readonly friendOptions: readonly FriendId[];
  readonly stickers: MenuSelection;
  readonly colours: MenuSelection;
  readonly friends: MenuSelection;
  /** "My letters": the letters already followed to a shop, in learning order (no counter). */
  readonly letterOptions: readonly ShopId[];
  readonly letters: MenuSelection;
  private activeTab: GarageTab = 'colour';

  constructor(
    private readonly journal: DeliveryJournal,
    allStickers: readonly Sticker[],
  ) {
    this.stickerOptions = [null, ...allStickers.filter((sticker) => isEarned(sticker, journal)).map((sticker) => sticker.id)];
    this.stickers = new MenuSelection(this.stickerOptions.length, this.stickerOptions.length, Math.max(0, this.stickerOptions.indexOf(journal.roofSticker)));
    this.colourOptions = journal.unlockedColours;
    this.colours = new MenuSelection(this.colourOptions.length, this.colourOptions.length, Math.max(0, this.colourOptions.indexOf(journal.colour)));
    // The album holds the animals honked on the road; the shopkeepers have their own tab (the mascots).
    this.friendOptions = journal.friends.filter((id) => !(id in KEEPERS));
    this.friends = new MenuSelection(Math.max(1, this.friendOptions.length), Math.max(1, this.friendOptions.length), 0);
    this.letterOptions = LETTER_ORDER.filter((shop) => journal.letterFollowed(shop) > 0);
    this.letters = new MenuSelection(Math.max(1, this.letterOptions.length), Math.max(1, this.letterOptions.length), 0);
  }

  /** The letter looked at in "my letters", if any (shown big with its picture, and heard). */
  get letter(): ShopId | null {
    return this.letterOptions[this.letters.index] ?? null;
  }

  /** Every animal of the album has been met: nothing more to discover there (the keepers do not count). */
  get albumComplete(): boolean {
    return this.friendOptions.length >= ALBUM_IDS.length;
  }

  /** The friend looked at in the album, if any (shown big, heard when picked). */
  get friend(): FriendId | null {
    return this.friendOptions[this.friends.index] ?? null;
  }

  get tab(): GarageTab {
    return this.activeTab;
  }

  /**
   * The tabs shown: the album and "my letters" appear once they hold something (user feedback: an
   * empty page with a "?" means nothing to a child).
   */
  get tabs(): readonly GarageTab[] {
    return GARAGE_TABS.filter((tab) => (tab === 'friends' ? this.friendOptions.length > 0 : tab === 'letters' ? this.letterOptions.length > 0 : true));
  }

  /** Selection of the tab in use. */
  get selection(): MenuSelection {
    if (this.activeTab === 'friends') return this.friends;
    if (this.activeTab === 'letters') return this.letters;
    return this.activeTab === 'colour' ? this.colours : this.stickers;
  }

  update(dt: number, frame: InputFrame): MenuAction {
    if (frame.pressed.a) return 'confirm';
    if (frame.pressed.b) return 'back';
    const step = frame.pressed.up ? -1 : frame.pressed.down ? 1 : 0;
    const tabs = this.tabs;
    const tab = tabs[Math.min(tabs.length - 1, Math.max(0, tabs.indexOf(this.activeTab) + step))]!;
    if (step !== 0) {
      // Every tab is one row: up and down only change tabs, and stop at the first and the last.
      if (tab === this.activeTab) return null;
      this.activeTab = tab;
      this.selection.resetIdle();
      return 'moved';
    }
    const action = this.selection.update(dt, frame);
    if (action === 'moved') {
      if (this.activeTab === 'mascot') this.journal.chooseRoofSticker(this.stickerOptions[this.stickers.index] ?? null);
      else if (this.activeTab === 'colour') this.journal.chooseColour(this.colourOptions[this.colours.index] ?? 0);
    }
    return action;
  }
}

/** The earned sticker on the vehicle roof, if any. */
export function roofStickerOf(journal: DeliveryJournal, allStickers: readonly Sticker[]): Sticker | null {
  const sticker = allStickers.find((candidate) => candidate.id === journal.roofSticker);
  return sticker && isEarned(sticker, journal) ? sticker : null;
}
