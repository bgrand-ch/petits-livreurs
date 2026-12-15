import { SHOPS, type KeeperId } from '../catalog/catalog';
import type { MissionDef } from '../mission/Mission';

/**
 * Decorative stickers for the journal (GDD §15.3, §15.4). A sticker is data: its picture and the
 * condition that earns it. Earned stickers are derived from the journal, never stored, so they
 * can never be lost. New kinds of sticker only need a new picture kind and a new condition kind.
 */
export type StickerPicture = { readonly kind: 'keeper'; readonly keeper: KeeperId };

export type StickerCondition = { readonly kind: 'missionComplete'; readonly missionId: string };

export interface Sticker {
  readonly id: string;
  readonly picture: StickerPicture;
  readonly condition: StickerCondition;
}

/** What a condition can look at: the journal, read-only. */
export interface StickerProgress {
  starsFor(missionId: string): number;
}

/** One keeper-head sticker per mission, earned the first time the mission is completed. */
export function keeperStickers(missions: readonly MissionDef[]): Sticker[] {
  return missions.map((mission) => ({
    id: `keeper-${mission.id}`,
    picture: { kind: 'keeper', keeper: SHOPS[mission.shop].keeper },
    condition: { kind: 'missionComplete', missionId: mission.id },
  }));
}

export function isEarned(sticker: Sticker, progress: StickerProgress): boolean {
  switch (sticker.condition.kind) {
    case 'missionComplete':
      return progress.starsFor(sticker.condition.missionId) > 0;
  }
}
