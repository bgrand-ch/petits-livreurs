import type { VehicleId } from '../../config/driving';
import type { LevelId } from '../../config/levels';
import type { ProductId, ShopId, SymbolId } from '../catalog/catalog';
import type { LineId } from '../dialogue/lines';
import type { Vec2 } from '../driving/vec2';
import type { OrderLine } from '../inventory/Inventory';

/** Voice lines used at each step of a mission. */
export interface MissionLines {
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
}

/** Voice lines around junctions (GDD §11). */
export interface NavigationLines {
  readonly junctionPrompt: LineId;
  readonly detourReminder: LineId;
  readonly rightWay: LineId;
}

/** Roadside animals, all from the Kenney Cube Pets pack (shopkeepers' species excluded). */
export const ANIMAL_SPECIES = ['cat', 'dog', 'chick', 'pig', 'cow', 'deer', 'beaver', 'hog', 'elephant', 'monkey', 'penguin'] as const;
export type AnimalSpecies = (typeof ANIMAL_SPECIES)[number];

export type SceneryItem =
  | { readonly kind: 'house'; readonly at: Vec2; readonly rotation: number; readonly variant: number }
  /** `variant` picks one of the tree models (the renderer wraps it around its list). */
  | { readonly kind: 'tree'; readonly at: Vec2; readonly scale: number; readonly rotation: number; readonly variant: number }
  /** Small things between the trees: bushes, flowers, rocks, stumps (`variant` picks the model). */
  | { readonly kind: 'decor'; readonly at: Vec2; readonly scale: number; readonly rotation: number; readonly variant: number }
  /** A friendly animal that waves when the vehicle honks nearby (appendix A4). */
  | { readonly kind: 'animal'; readonly species: AnimalSpecies; readonly at: Vec2; readonly rotation: number };

/** What the shopkeeper asks for at one level, and the voice line that says it. */
export interface LevelOrder {
  readonly order: readonly OrderLine[];
  readonly say: LineId;
}

/**
 * A mission is pure data (GDD §17.2): adding a mission never requires new gameplay code.
 * The road itself is generated while driving (route recipe per vehicle and level, see ROUTES).
 */
export interface MissionDef {
  readonly id: string;
  readonly shop: ShopId;
  readonly vehicle: VehicleId;
  readonly learningGoal: string;
  /** The order at each level chosen by the child (GDD §3): same road, different help and notion. */
  readonly levels: Readonly<Record<LevelId, LevelOrder>>;
  /** Products offered in the loading area (the order plus friendly distractors). */
  readonly shelf: readonly ProductId[];
  /** Picture to look for on the road signs and at the station (same as the shop front, appendix A1). */
  readonly destinationSign: SymbolId;
  readonly lines: MissionLines;
}
