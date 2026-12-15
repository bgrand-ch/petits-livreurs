import type { ShopId } from '../catalog/catalog';
import type { MissionDef } from '../mission/Mission';
import type { StickerProgress } from './stickers';

/**
 * The village that grows prettier (user request): each mission completed for the first time adds
 * one decoration around the depot, for good. Finite and concrete ("I made that"), never a
 * counter (GDD §27 rule 15). Derived from the journal, never stored, so it can never be lost.
 */
export type VillageDecoration = 'pond' | 'garden' | 'picnic' | 'mill' | 'flowers' | 'tower' | 'orchard' | 'vegetablePatch';

/** What each shop gives the village, in its own spirit. */
export const VILLAGE_GIFTS: Readonly<Record<ShopId, VillageDecoration>> = {
  glacier: 'pond',
  market: 'garden',
  confiserie: 'picnic',
  bakery: 'mill',
  florist: 'flowers',
  toyShop: 'tower',
  fruitStand: 'orchard',
  greengrocer: 'vegetablePatch',
};

/** Decorations earned so far, in mission order. */
export function villageDecorations(missions: readonly MissionDef[], progress: StickerProgress): VillageDecoration[] {
  return missions.filter((mission) => progress.starsFor(mission.id) > 0).map((mission) => VILLAGE_GIFTS[mission.shop]);
}
