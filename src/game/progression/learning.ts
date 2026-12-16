import type { VehicleId } from '../../config/driving';
import { GAMEPLAY } from '../../config/gameplay';
import { FIRST_LEVELS, VEHICLE_LEVELS, type LevelId } from '../../config/levels';
import type { ShopId } from '../catalog/catalog';

/**
 * What the child has learnt so far, deduced from the journal (GDD §3.5, §12.3): which levels are
 * open, and which letters are known. Pure: the journal only keeps counts.
 */

/**
 * Levels open for a vehicle: the first three, then each next level of its ladder once the level
 * before it was won `openAfter` times (with this vehicle). Never a visible lock: a level not
 * open yet is simply not shown.
 */
export function openLevels(vehicle: VehicleId, winsAt: (level: LevelId) => number, config: { readonly openAfter: number } = GAMEPLAY.levels): LevelId[] {
  const open: LevelId[] = [];
  for (const level of VEHICLE_LEVELS[vehicle]) {
    const previous = open.at(-1);
    if (FIRST_LEVELS.includes(level) || (previous !== undefined && previous === level - 1 && winsAt(previous) >= config.openAfter)) open.push(level);
    else break;
  }
  return open;
}

/**
 * Order in which the letters come (user request: never at random). The van's shops first (the
 * letters are a van level), easy to tell apart by eye and by ear: G, S, F, T, then the train
 * shops P, C, B and M (C after P: it looks like G).
 */
export const LETTER_ORDER: readonly ShopId[] = ['glacier', 'confiserie', 'florist', 'toyShop', 'market', 'bakery', 'fruitStand', 'greengrocer'];

/** Letters the child meets on the signs, and those followed often enough for a small picture. */
export interface LetterProgress {
  readonly known: readonly ShopId[];
  readonly small: readonly ShopId[];
}

/**
 * Two letters to start; a new one each time the letters already known were followed `newAfter`
 * more times. A letter's picture turns small once it was followed `smallAfter` times.
 */
export function letterProgress(followed: (shop: ShopId) => number, config: { readonly start: number; readonly newAfter: number; readonly smallAfter: number } = GAMEPLAY.letters): LetterProgress {
  const total = LETTER_ORDER.reduce((sum, shop) => sum + followed(shop), 0);
  const known = LETTER_ORDER.slice(0, Math.min(LETTER_ORDER.length, config.start + Math.floor(total / config.newAfter)));
  return { known, small: known.filter((shop) => followed(shop) >= config.smallAfter) };
}
