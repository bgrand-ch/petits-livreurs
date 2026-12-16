import { KEEPERS, type KeeperId } from '../catalog/catalog';
import { ANIMAL_SPECIES, type SceneryItem } from '../mission/Mission';

/**
 * The album of friends met on the road (user request): every animal the child can meet, a finite
 * collection to discover, shown without any counter (GDD §27 rule 15). A friend is met when the
 * vehicle passes close to it; keepers are met when the child delivers to them.
 */
export const FRIEND_IDS = [...(Object.keys(KEEPERS) as KeeperId[]), ...ANIMAL_SPECIES, 'parrot', 'fish'] as const;
export type FriendId = (typeof FRIEND_IDS)[number];

export const isFriendId = (value: unknown): value is FriendId => (FRIEND_IDS as readonly unknown[]).includes(value);

/** The friend a scenery item shows, if any (an animal, or the creature of a surprise). */
export function friendOf(item: SceneryItem): FriendId | null {
  if (item.kind === 'animal') return item.species;
  if (item.kind !== 'surprise') return null;
  switch (item.surprise) {
    case 'peekaboo':
      return item.species;
    case 'parrot':
      return 'parrot';
    case 'fish':
      return 'fish';
    case 'ducks':
      return 'chick';
    case 'balloon':
      return null;
  }
}
