import { describe, expect, it } from 'vitest';
import { DeliveryJournal, type JournalStorage } from '../../src/game/progression/DeliveryJournal';
import { Garage, roofStickerOf } from '../../src/game/progression/Garage';
import { keeperStickers } from '../../src/game/progression/stickers';
import { MISSIONS } from '../../src/game/mission/missions';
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
const IDS = MISSIONS.map((m) => m.id);

function journalWith(completed: string[], storage = new MemoryStorage()): DeliveryJournal {
  const journal = new DeliveryJournal(storage, IDS);
  for (const id of completed) journal.recordDelivery(id, []);
  return journal;
}

describe('Garage (roof sticker and colour, GDD §15.3)', () => {
  it('offers no sticker, then only the earned ones; starts on the sticker row', () => {
    const garage = new Garage(journalWith(['mission-001', 'mission-003']), STICKERS);
    expect(garage.stickerOptions).toEqual([null, 'keeper-mission-001', 'keeper-mission-003']);
    expect(garage.row).toBe('sticker');
  });

  it('sticks the chosen sticker on the roof at once, and keeps it after a reload', () => {
    const storage = new MemoryStorage();
    const journal = journalWith(['mission-002'], storage);
    const garage = new Garage(journal, STICKERS);
    expect(garage.update(0.1, frame({ pressed: ['right'] }))).toBe('moved');
    expect(journal.roofSticker).toBe('keeper-mission-002');
    const reloaded = new DeliveryJournal(storage, IDS);
    expect(roofStickerOf(reloaded, STICKERS)?.id).toBe('keeper-mission-002');
    // Back to "no sticker".
    garage.update(0.1, frame({ pressed: ['left'] }));
    expect(journal.roofSticker).toBeNull();
  });

  it('switches rows with up and down; left and right then change the colour', () => {
    const journal = journalWith(['mission-001']);
    const garage = new Garage(journal, STICKERS);
    garage.update(0.1, frame({ pressed: ['down'] }));
    expect(garage.row).toBe('colour');
    garage.update(0.1, frame({ pressed: ['right'] }));
    expect(journal.colour).toBe(1);
    expect(journal.roofSticker).toBeNull();
    garage.update(0.1, frame({ pressed: ['up'] }));
    expect(garage.row).toBe('sticker');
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
