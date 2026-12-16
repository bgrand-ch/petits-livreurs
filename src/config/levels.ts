import type { VehicleId } from './driving';

/**
 * The levels the child picks on screen before each mission (GDD §3, §12.3): a ladder where each
 * step brings **one** new notion (user request: "une notion à la fois"). The first three are
 * always open; the next ones open one by one after a few successes (`GAMEPLAY.levels`), never
 * behind a visible lock. Every generated route stays completable whatever the level.
 *
 * 1 pictures, help from the start · 2 more items · 3 dice dots next to the picture ·
 * 4 digits · 5 letters on the signs · 6 a tour of two clients (van only).
 */
export type LevelId = 1 | 2 | 3 | 4 | 5 | 6;

export const LEVEL_IDS: readonly LevelId[] = [1, 2, 3, 4, 5, 6];

export interface LevelConfig {
  /** Useful product, right sign and delivery button pulse gently from the start (no 8 s wait). */
  readonly hintsFromStart: boolean;
  /** Road signs, shop front and destination reminder: a picture, or a letter with its picture. */
  readonly signStyle: 'picture' | 'letter';
  /**
   * How quantities are shown on the order: one picture per item, dice dots (quantity seen at a
   * glance) or a digit, each next to one picture (GDD §3.4: collections, then dots, then digits).
   */
  readonly orderStyle: 'pictures' | 'dots' | 'digits';
  /**
   * The order is drawn at random each play within these bounds (user request: randomness in the
   * goods): number of items, and number of kinds of product. On a tour: for each client.
   */
  readonly orderSize: { readonly min: number; readonly max: number };
  readonly kinds: { readonly min: number; readonly max: number };
  /**
   * Most items of one same product in an order (user feedback: from level 2, not too many identical
   * goods). Three at the digits levels, so the digits still go beyond 2.
   */
  readonly maxSame: number;
  /** Two clients in one trip: the child loads both orders and chooses who to serve first. */
  readonly tour: boolean;
}

export const LEVELS: Readonly<Record<LevelId, LevelConfig>> = {
  1: { hintsFromStart: true, signStyle: 'picture', orderStyle: 'pictures', orderSize: { min: 1, max: 2 }, kinds: { min: 1, max: 1 }, maxSame: 2, tour: false },
  2: { hintsFromStart: false, signStyle: 'picture', orderStyle: 'pictures', orderSize: { min: 2, max: 4 }, kinds: { min: 2, max: 2 }, maxSame: 2, tour: false },
  3: { hintsFromStart: false, signStyle: 'picture', orderStyle: 'dots', orderSize: { min: 2, max: 4 }, kinds: { min: 2, max: 2 }, maxSame: 2, tour: false },
  4: { hintsFromStart: false, signStyle: 'picture', orderStyle: 'digits', orderSize: { min: 3, max: 5 }, kinds: { min: 2, max: 2 }, maxSame: 3, tour: false },
  5: { hintsFromStart: false, signStyle: 'letter', orderStyle: 'digits', orderSize: { min: 3, max: 5 }, kinds: { min: 2, max: 2 }, maxSame: 3, tour: false },
  6: { hintsFromStart: false, signStyle: 'letter', orderStyle: 'digits', orderSize: { min: 1, max: 3 }, kinds: { min: 1, max: 2 }, maxSame: 2, tour: true },
};

export const DEFAULT_LEVEL: LevelId = 1;

/** Levels open from the start: the ladder goes on from the last of them. */
export const FIRST_LEVELS: readonly LevelId[] = [1, 2, 3];

/**
 * The vehicle carries the age (user decision): the train, for the youngest (3 years), stays on
 * the first three steps; the van, for the older child (5–6), climbs the whole ladder.
 */
export const VEHICLE_LEVELS: Readonly<Record<VehicleId, readonly LevelId[]>> = {
  train: [1, 2, 3],
  truck: LEVEL_IDS,
};

/** Products on the loading shelf: the order, more of the shop's goods, and a friendly intruder. */
export const SHELF = { size: 4, intruders: 1 } as const;

export const isLevelId = (value: unknown): value is LevelId => LEVEL_IDS.includes(value as LevelId);

/**
 * How a generated route is put together: road pieces, then a fork, again, then the arrival.
 * The vehicle carries the age: the train (youngest child) has almost no choice, the truck
 * (older child, 5–6) has more forks and more branches. Levels add complexity on top.
 * On a tour, the first fork is the choice of the first client; `forks` count the forks on the
 * way to the second one.
 */
export interface RouteRecipe {
  /** Forks to pass before the destination. */
  readonly forks: number;
  /** Branches at each fork: left / right, or left / straight on / right. */
  readonly branches: 2 | 3;
  /** Ordinary road pieces before each fork and before the arrival. */
  readonly roadPieces: number;
  /** Most holes, bumps and puddles on one ordinary road piece (truck only). */
  readonly hazards: number;
}

/**
 * Route recipes per vehicle, for the levels it plays. Road complexity grows on its own scale,
 * at a moment where no new loading notion is asked (three roads come with the digits, which
 * only change the order card).
 */
export const ROUTES: Readonly<{ train: Readonly<Record<1 | 2 | 3, RouteRecipe>>; truck: Readonly<Record<LevelId, RouteRecipe>> }> = {
  train: {
    1: { forks: 0, branches: 2, roadPieces: 4, hazards: 0 },
    2: { forks: 0, branches: 2, roadPieces: 5, hazards: 0 },
    3: { forks: 1, branches: 2, roadPieces: 3, hazards: 0 },
  },
  truck: {
    1: { forks: 1, branches: 2, roadPieces: 2, hazards: 1 },
    2: { forks: 2, branches: 2, roadPieces: 2, hazards: 2 },
    3: { forks: 2, branches: 2, roadPieces: 2, hazards: 2 },
    4: { forks: 2, branches: 3, roadPieces: 2, hazards: 2 },
    5: { forks: 2, branches: 3, roadPieces: 2, hazards: 2 },
    6: { forks: 1, branches: 2, roadPieces: 2, hazards: 2 },
  },
};

/** The route recipe of a vehicle at a level (a level beyond its ladder plays its last step). */
export function routeFor(vehicle: VehicleId, level: LevelId): RouteRecipe {
  if (vehicle === 'truck') return ROUTES.truck[level];
  return ROUTES.train[Math.min(level, 3) as 1 | 2 | 3];
}
