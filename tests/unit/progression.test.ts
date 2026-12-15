import { describe, expect, it } from 'vitest';
import { KEEPER_ICONS } from '../../src/art/icons';
import { GAMEPLAY } from '../../src/config/gameplay';
import { PALETTE } from '../../src/config/palette';
import { vec2 } from '../../src/game/driving/vec2';
import { MISSIONS } from '../../src/game/mission/missions';
import { isEarned, keeperStickers } from '../../src/game/progression/stickers';
import { AnimalReactions } from '../../src/game/scenery/AnimalReactions';

describe('stickers', () => {
  const stickers = keeperStickers(MISSIONS);

  it('has one keeper sticker per mission, each with a picture and a valid condition', () => {
    expect(stickers).toHaveLength(MISSIONS.length);
    expect(new Set(stickers.map((s) => s.id)).size).toBe(stickers.length);
    const missionIds = MISSIONS.map((m) => m.id);
    for (const sticker of stickers) {
      expect(KEEPER_ICONS[sticker.picture.keeper]).toBeTruthy();
      expect(missionIds).toContain(sticker.condition.missionId);
    }
  });

  it('is earned by the first success of its mission, and never lost', () => {
    const stars: Record<string, number> = {};
    const progress = { starsFor: (id: string) => stars[id] ?? 0 };
    const first = stickers[0]!;
    expect(isEarned(first, progress)).toBe(false);
    stars[first.condition.missionId] = 1;
    expect(isEarned(first, progress)).toBe(true);
    stars[first.condition.missionId] = 7;
    expect(isEarned(first, progress)).toBe(true);
  });

  it('has a reward colour for every mission, after the starting colour', () => {
    expect(PALETTE.vehicleColours.length).toBe(MISSIONS.length + 1);
  });
});

describe('AnimalReactions (appendix A4)', () => {
  const animals = [
    { id: 'a', at: vec2(0, 0) },
    { id: 'b', at: vec2(4, 0) },
    { id: 'c', at: vec2(50, 0) },
  ];

  it('makes only the nearest resting animal in range wave, once and slowly', () => {
    const reactions = new AnimalReactions(GAMEPLAY);
    expect(reactions.honk(vec2(3, 0), animals)).toBe('b');
    expect(reactions.progress('b')).toBe(0);
    expect(reactions.progress('a')).toBeNull();
    reactions.update(GAMEPLAY.animalReactionDuration / 2);
    expect(reactions.progress('b')).toBeCloseTo(0.5);
    expect(reactions.waving).toEqual(['b']);
    reactions.update(GAMEPLAY.animalReactionDuration);
    expect(reactions.progress('b')).toBeNull();
  });

  it('ignores animals out of range', () => {
    expect(new AnimalReactions(GAMEPLAY).honk(vec2(30, 0), animals)).toBeNull();
  });

  it('waves one animal at a time, and lets it rest before reacting again', () => {
    const reactions = new AnimalReactions(GAMEPLAY);
    reactions.honk(vec2(4, 0), animals);
    reactions.update(1);
    expect(reactions.honk(vec2(4, 0), animals)).toBeNull(); // One wave at a time (GDD §5.3).
    reactions.update(GAMEPLAY.animalReactionDuration);
    expect(reactions.honk(vec2(4, 0), animals)).toBe('a'); // The other animal, while the first rests.
    reactions.update(GAMEPLAY.animalReactionDuration);
    expect(reactions.honk(vec2(4, 0), animals)).toBeNull(); // Both are resting.
    reactions.update(GAMEPLAY.animalReactionCooldown);
    expect(reactions.honk(vec2(4, 0), animals)).toBe('b');
  });
});
