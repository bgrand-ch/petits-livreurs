import { describe, expect, it } from 'vitest';
import { WORLD } from '../../src/config/world';
import { SHOP_IDS } from '../../src/game/catalog/catalog';
import { MISSIONS } from '../../src/game/mission/missions';
import { VILLAGE_GIFTS, villageDecorations } from '../../src/game/progression/village';

const progress = (done: readonly string[]) => ({ starsFor: (id: string) => (done.includes(id) ? 1 : 0) });

describe('village that grows prettier', () => {
  it('starts bare and gains one decoration per mission completed for the first time', () => {
    expect(villageDecorations(MISSIONS, progress([]))).toEqual([]);
    expect(villageDecorations(MISSIONS, progress(['mission-001']))).toEqual(['pond']);
    expect(villageDecorations(MISSIONS, progress(MISSIONS.map((m) => m.id)))).toHaveLength(MISSIONS.length);
  });

  it('gives each shop its own decoration, each with its own spot', () => {
    const gifts = SHOP_IDS.map((id) => VILLAGE_GIFTS[id]);
    expect(new Set(gifts).size).toBe(SHOP_IDS.length);
    for (const gift of gifts) expect(WORLD.village.spots[gift]).toBeDefined();
  });
});
