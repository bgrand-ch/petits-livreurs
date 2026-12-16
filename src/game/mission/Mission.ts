import type { VehicleId } from '../../config/driving';
import type { ProductId, ShopId, SymbolId } from '../catalog/catalog';
import type { LineId } from '../dialogue/lines';
import type { Vec2 } from '../driving/vec2';

/** Voice lines used at each step of a mission. */
export interface MissionLines {
  /** The keeper's hello before the order (the order itself is put together each play). */
  readonly greeting: LineId;
  readonly notNeeded: LineId;
  readonly orderReady: LineId;
  readonly letsGo: LineId;
  /** Said at forks (every mission may meet a fork at some level). */
  readonly navigation: NavigationLines;
  readonly arriving: LineId;
  /** Said when a train passes its station and makes another lap. */
  readonly anotherLap?: LineId;
  readonly deliverPrompt: LineId;
  readonly thanks: LineId;
  /**
   * Said when the child picks this shop's goods for another one (user request: the intruder
   * explains where it belongs): "Ça, c'est pour Monsieur Lion, au glacier !"
   */
  readonly belongsHere: LineId;
}

/** Voice lines around junctions (GDD §11). */
export interface NavigationLines {
  readonly junctionPrompt: LineId;
  readonly detourReminder: LineId;
  readonly rightWay: LineId;
  /** From level 5, when the letter is known: "Cherche la lettre G. G, comme glace !" */
  readonly letterPrompt: LineId;
}

/** Roadside animals, all from the Kenney Cube Pets pack (shopkeepers' species excluded). */
export const ANIMAL_SPECIES = ['cat', 'dog', 'chick', 'pig', 'cow', 'deer', 'beaver', 'hog', 'elephant', 'penguin'] as const;
export type AnimalSpecies = (typeof ANIMAL_SPECIES)[number];

export type SceneryItem =
  | { readonly kind: 'house'; readonly at: Vec2; readonly rotation: number; readonly variant: number }
  /** `variant` picks one of the tree models (the renderer wraps it around its list). */
  | { readonly kind: 'tree'; readonly at: Vec2; readonly scale: number; readonly rotation: number; readonly variant: number }
  /** Small things between the trees: bushes, flowers, rocks, stumps (`variant` picks the model). */
  | { readonly kind: 'decor'; readonly at: Vec2; readonly scale: number; readonly rotation: number; readonly variant: number }
  /** A friendly animal that waves when the vehicle honks nearby (appendix A4). */
  | { readonly kind: 'animal'; readonly species: AnimalSpecies; readonly at: Vec2; readonly rotation: number }
  /**
   * A little surprise by the road (user request): it plays once when the vehicle comes near.
   * `species` is the animal of a peekaboo; `rotation` faces the road.
   */
  | { readonly kind: 'surprise'; readonly surprise: SurpriseKind; readonly species: AnimalSpecies; readonly at: Vec2; readonly rotation: number }
  /** A summer patch, bigger than a bush: it keeps its own room (`sceneryGap.patch`). */
  | { readonly kind: 'patch'; readonly patch: PatchKind; readonly at: Vec2; readonly rotation: number };

/** Summer patches (summer ambiance): a little field, a flower bed, a camping tent, water lilies; little hills in every season. */
export type PatchKind = 'wheat' | 'corn' | 'flowers' | 'tent' | 'lilies' | 'hill';

/**
 * Peekaboo: an animal pops out of a bush. Parrot: it flies off a stump. Balloon: it slips off a
 * planter and floats away. Under a bridge: a fish jumps out of the stream, or ducklings waddle by.
 */
export type SurpriseKind = 'peekaboo' | 'parrot' | 'balloon' | 'fish' | 'ducks';
/** Small animals that may hide in a bush for a peekaboo. */
export const PEEKABOO_SPECIES = ['cat', 'dog', 'chick', 'pig', 'beaver'] as const satisfies readonly AnimalSpecies[];

/**
 * A mission is pure data (GDD §17.2): adding a mission never requires new gameplay code.
 * The road itself is generated while driving (route recipe per vehicle and level, see ROUTES).
 */
export interface MissionDef {
  readonly id: string;
  readonly shop: ShopId;
  readonly vehicle: VehicleId;
  readonly learningGoal: string;
  /**
   * The shop's goods. Each play draws its order from them within the level's bounds, and a
   * shelf with more goods and a friendly intruder (`orders.ts`, user request: randomness).
   */
  readonly goods: readonly ProductId[];
  /** Picture to look for on the road signs and at the station (same as the shop front, appendix A1). */
  readonly destinationSign: SymbolId;
  readonly lines: MissionLines;
  /** A free drive (the training): no order, an endless road where every branch is good. */
  readonly free?: true;
  /** On a tour (level 6, van only), the second client of the trip: another van mission's id. */
  readonly tourWith?: string;
}
