import { describe, expect, it } from 'vitest';
import { DeliveryJournal, type JournalStorage } from '../../src/game/progression/DeliveryJournal';
import { FRIEND_IDS } from '../../src/game/progression/friends';
import { Garage, roofStickerOf } from '../../src/game/progression/Garage';
import { keeperStickers } from '../../src/game/progression/stickers';
import { MISSIONS, rewardOrder } from '../../src/game/mission/missions';
import { frame } from './helpers';

class MemoryStorage implements JournalStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

const STICKERS = keeperStickers(MISSIONS);
const IDS = rewardOrder(MISSIONS);

function journalWith(completed: string[], storage = new MemoryStorage()): DeliveryJournal {
  const journal = new DeliveryJournal(storage, IDS);
  for (const id of completed) journal.recordDelivery(id, []);
  return journal;
}

describe('Garage (tabs: colour, mascot, then album and letters once filled; GDD §15.3)', () => {
  it('starts on the colour tab and offers only the earned colours', () => {
    const garage = new Garage(journalWith(['mission-001', 'mission-003']), STICKERS);
    expect(garage.tab).toBe('colour');
    expect(garage.colourOptions).toEqual([0, 1, 3]);
  });

  it('picks a colour with right: applied at once and kept in the journal', () => {
    const storage = new MemoryStorage();
    const journal = journalWith(['mission-002'], storage);
    const garage = new Garage(journal, STICKERS);
    garage.update(0.1, frame({ pressed: ['right'] }));
    expect(journal.colour).toBe(2);
    expect(new DeliveryJournal(storage, IDS).colour).toBe(2);
  });

  it('goes down to the mascot tab: no mascot first, then only the earned ones', () => {
    const journal = journalWith(['mission-001', 'mission-003']);
    const garage = new Garage(journal, STICKERS);
    garage.update(0.1, frame({ pressed: ['down'] }));
    expect(garage.tab).toBe('mascot');
    expect(garage.stickerOptions).toEqual([null, 'keeper-mission-001', 'keeper-mission-003']);
    garage.update(0.1, frame({ pressed: ['right'] }));
    expect(roofStickerOf(journal, STICKERS)?.id).toBe('keeper-mission-001');
    garage.update(0.1, frame({ pressed: ['left'] }));
    expect(journal.roofSticker).toBeNull();
  });

  it('shows the album and "my letters" only once they hold something', () => {
    const empty = new Garage(journalWith(['mission-001']), STICKERS);
    expect(empty.tabs).toEqual(['colour', 'mascot']);
    for (let i = 0; i < 3; i++) empty.update(0.1, frame({ pressed: ['down'] }));
    expect(empty.tab).toBe('mascot');
  });

  it('has the album tab, which is only looked at; up goes back', () => {
    const journal = journalWith(['mission-001']);
    journal.meetFriend('cow');
    journal.meetFriend('pig');
    const garage = new Garage(journal, STICKERS);
    garage.update(0.1, frame({ pressed: ['down'] }));
    garage.update(0.1, frame({ pressed: ['down'] }));
    expect(garage.tab).toBe('friends');
    // The album keeps its own order, whatever the order of the meetings.
    const [first, second] = garage.friendOptions;
    expect(garage.friend).toBe(first);
    garage.update(0.1, frame({ pressed: ['right'] }));
    expect(garage.friend).toBe(second);
    expect(journal.colour).toBe(0);
    garage.update(0.1, frame({ pressed: ['up'] }));
    expect(garage.tab).toBe('mascot');
  });

  it('ends on "my letters": the letters already followed, in learning order, never past the last tab', () => {
    const journal = journalWith([]);
    journal.followLetters(['florist', 'glacier']);
    const garage = new Garage(journal, STICKERS);
    for (let i = 0; i < 5; i++) garage.update(0.1, frame({ pressed: ['down'] }));
    expect(garage.tab).toBe('letters');
    expect(garage.letterOptions).toEqual(['glacier', 'florist']);
    expect(garage.letter).toBe('glacier');
    garage.update(0.1, frame({ pressed: ['right'] }));
    expect(garage.letter).toBe('florist');
    expect(new Garage(journalWith([]), STICKERS).letter).toBeNull();
  });

  it('keeps the shopkeepers out of the album: they have the mascot tab', () => {
    const journal = journalWith(['mission-001']);
    journal.meetFriend('lion');
    journal.meetFriend('cow');
    expect(new Garage(journal, STICKERS).friendOptions).toEqual(['cow']);
  });

  it('completes the album with the animals alone: the shopkeepers never count (no "?" left for ever)', () => {
    const journal = journalWith(['mission-001']);
    for (const id of FRIEND_IDS.filter((friend) => friend !== 'fish')) journal.meetFriend(id);
    expect(new Garage(journal, STICKERS).albumComplete).toBe(false);
    journal.meetFriend('fish');
    expect(new Garage(journal, STICKERS).albumComplete).toBe(true);
  });

  it('closes with A or B', () => {
    const garage = new Garage(journalWith([]), STICKERS);
    expect(garage.update(0.1, frame({ pressed: ['b'] }))).toBe('back');
    expect(garage.update(0.1, frame({ pressed: ['a'] }))).toBe('confirm');
  });

  it('never shows a sticker that is not earned (old or edited save)', () => {
    const journal = journalWith([]);
    journal.chooseRoofSticker('keeper-mission-004');
    expect(roofStickerOf(journal, STICKERS)).toBeNull();
  });
});
