import { describe, expect, it } from 'vitest';
import type { LevelId } from '../../src/config/levels';
import { SHOP_IDS, type ShopId } from '../../src/game/catalog/catalog';
import { LETTER_ORDER, letterProgress, openLevels } from '../../src/game/progression/learning';

const wins = (table: Partial<Record<LevelId, number>>) => (level: LevelId) => table[level] ?? 0;
const followed = (table: Partial<Record<ShopId, number>>) => (shop: ShopId) => table[shop] ?? 0;

describe('level ladder (one new thing per step)', () => {
  it('opens the first three levels from the start', () => {
    expect(openLevels('truck', wins({}))).toEqual([1, 2, 3]);
    expect(openLevels('train', wins({}))).toEqual([1, 2, 3]);
  });

  it('opens the next level after two wins at the last open one, one step at a time', () => {
    expect(openLevels('truck', wins({ 3: 1 }))).toEqual([1, 2, 3]);
    expect(openLevels('truck', wins({ 3: 2 }))).toEqual([1, 2, 3, 4]);
    expect(openLevels('truck', wins({ 3: 2, 5: 9 }))).toEqual([1, 2, 3, 4]);
    expect(openLevels('truck', wins({ 3: 2, 4: 2, 5: 2 }))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('keeps the train simple: it stops at level 3', () => {
    expect(openLevels('train', wins({ 3: 9, 4: 9 }))).toEqual([1, 2, 3]);
  });
});

describe('letters (a fixed order, never at random)', () => {
  it('lists every shop once, G and S first', () => {
    expect(new Set(LETTER_ORDER)).toEqual(new Set(SHOP_IDS));
    expect(LETTER_ORDER).toHaveLength(SHOP_IDS.length);
    expect(LETTER_ORDER.slice(0, 2)).toEqual(['glacier', 'confiserie']);
  });

  it('starts with two letters and adds one every three successes', () => {
    expect(letterProgress(followed({})).known).toEqual(['glacier', 'confiserie']);
    expect(letterProgress(followed({ glacier: 2 })).known).toHaveLength(2);
    expect(letterProgress(followed({ glacier: 2, confiserie: 1 })).known).toEqual(['glacier', 'confiserie', 'florist']);
    expect(letterProgress(followed({ glacier: 50 })).known).toEqual(LETTER_ORDER);
  });

  it('shrinks the picture next to a letter once it was followed three times', () => {
    expect(letterProgress(followed({ glacier: 3, confiserie: 2 })).small).toEqual(['glacier']);
  });
});
