import { describe, expect, it } from 'vitest';
import { DeliveryJournal, type JournalStorage } from '../../src/game/progression/DeliveryJournal';

class MemoryStorage implements JournalStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

const KEY = 'petits-livreurs.journal';
const MISSION_IDS = ['mission-001', 'mission-002', 'mission-003'];

describe('DeliveryJournal', () => {
  it('starts empty and persists stars, deliveries, level and colour', () => {
    const storage = new MemoryStorage();
    const journal = new DeliveryJournal(storage, MISSION_IDS);
    expect(journal.totalStars).toBe(0);
    expect(journal.level).toBe(1);
    journal.recordDelivery('mission-001', ['iceCream', 'iceCream', 'popsicle']);
    journal.recordDelivery('mission-001', ['iceCream']);
    journal.chooseLevel(3);
    journal.chooseColour(1);

    const reloaded = new DeliveryJournal(storage, MISSION_IDS);
    expect(reloaded.starsFor('mission-001')).toBe(2);
    expect(reloaded.deliveredCount('iceCream')).toBe(3);
    expect(reloaded.deliveredProducts).toEqual(['iceCream', 'popsicle']);
    expect(reloaded.level).toBe(3);
    expect(reloaded.colour).toBe(1);
  });

  it('unlocks one colour per mission completed for the first time, and refuses unearned colours', () => {
    const journal = new DeliveryJournal(new MemoryStorage(), MISSION_IDS);
    expect(journal.unlockedColours).toEqual([0]);
    journal.chooseColour(2);
    expect(journal.colour).toBe(0);

    journal.recordDelivery('mission-002', ['apple']);
    journal.recordDelivery('mission-002', ['apple']);
    expect(journal.unlockedColours).toEqual([0, 2]);
    expect(journal.rewardColourOf('mission-002')).toBe(2);
    journal.chooseColour(2);
    expect(journal.colour).toBe(2);
  });

  it('keeps the stars of a version 1 save (migration)', () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, '{"version":1,"stars":{"mission-001":3}}');
    const journal = new DeliveryJournal(storage, MISSION_IDS);
    expect(journal.starsFor('mission-001')).toBe(3);
    expect(journal.unlockedColours).toEqual([0, 1]);
    expect(journal.level).toBe(1);
  });

  it.each([
    ['corrupted JSON', '{not json'],
    ['wrong shape', '{"version":2,"stars":"lots"}'],
    ['unknown version', '{"version":0,"stars":{"mission-001":3}}'],
    ['negative stars', '{"version":2,"stars":{"mission-001":-1},"delivered":{},"colour":0,"level":1}'],
    ['unknown product', '{"version":2,"stars":{},"delivered":{"rocket":2},"colour":0,"level":1}'],
    ['bad level', '{"version":2,"stars":{},"delivered":{},"colour":0,"level":7}'],
  ])('falls back to a playable empty journal on %s', (_, raw) => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, raw);
    const journal = new DeliveryJournal(storage, MISSION_IDS);
    expect(journal.totalStars).toBe(0);
    journal.recordDelivery('mission-001', ['iceCream']);
    expect(journal.starsFor('mission-001')).toBe(1);
  });

  it('falls back to the starting colour when the save names a colour that is not earned', () => {
    const storage = new MemoryStorage();
    storage.items.set(KEY, '{"version":2,"stars":{},"delivered":{},"colour":5,"level":2}');
    const journal = new DeliveryJournal(storage, MISSION_IDS);
    expect(journal.colour).toBe(0);
    expect(journal.level).toBe(2);
  });

  it('keeps working when storage is unavailable or throws', () => {
    const throwing: JournalStorage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    const journal = new DeliveryJournal(throwing, MISSION_IDS);
    journal.recordDelivery('mission-001', ['iceCream']);
    expect(journal.starsFor('mission-001')).toBe(1);
    expect(new DeliveryJournal(null).totalStars).toBe(0);
  });
});
