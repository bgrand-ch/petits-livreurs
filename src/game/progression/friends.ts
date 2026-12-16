import { KEEPERS, type KeeperId } from '../catalog/catalog';
import { ANIMAL_SPECIES, type SceneryItem } from '../mission/Mission';

/**
 * The album of friends met on the road (user request): every animal the child can meet, a finite
 * collection to discover, shown without any counter (GDD §27 rule 15). An animal joins the
 * album once the child honks close to it.
 */
export const ALBUM_IDS = [...ANIMAL_SPECIES, 'parrot', 'fish'] as const;

/**
 * Every friend the journal keeps: the keepers, met on delivery, then the animals of the album. The
 * garage shows the keepers in the mascots tab, never in the album.
 */
export const FRIEND_IDS = [...(Object.keys(KEEPERS) as KeeperId[]), ...ALBUM_IDS] as const;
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
