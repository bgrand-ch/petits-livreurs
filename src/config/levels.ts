import type { VehicleId } from './driving';

/**
 * The three levels the child picks on screen before each mission (GDD §3, Phase 7).
 * A level changes the help, the notion practised and the route recipe (number of forks and
 * branches, see ROUTES); every generated route stays completable whatever the level.
 */
export type LevelId = 1 | 2 | 3;

export const LEVEL_IDS: readonly LevelId[] = [1, 2, 3];

export interface LevelConfig {
  /** Useful product, right sign and delivery button pulse gently from the start (no 8 s wait). */
  readonly hintsFromStart: boolean;
  /** Road signs, shop front and destination reminder: a picture, or a big letter with a small picture. */
  readonly signStyle: 'picture' | 'letter';
  /** Order bubble: one picture per item, or a digit next to one picture. */
  readonly orderStyle: 'pictures' | 'digits';
  /** Bounds checked by the mission data tests (items in the order, kinds of product). */
  readonly orderSize: { readonly min: number; readonly max: number };
  readonly maxKinds: number;
}

export const LEVELS: Readonly<Record<LevelId, LevelConfig>> = {
  1: { hintsFromStart: true, signStyle: 'picture', orderStyle: 'pictures', orderSize: { min: 1, max: 2 }, maxKinds: 1 },
  2: { hintsFromStart: false, signStyle: 'picture', orderStyle: 'pictures', orderSize: { min: 2, max: 4 }, maxKinds: 2 },
  3: { hintsFromStart: false, signStyle: 'letter', orderStyle: 'digits', orderSize: { min: 3, max: 5 }, maxKinds: 2 },
};

export const DEFAULT_LEVEL: LevelId = 1;

export const isLevelId = (value: unknown): value is LevelId => LEVEL_IDS.includes(value as LevelId);

/**
 * How a generated route is put together: road pieces, then a fork, again, then the arrival.
 * The vehicle carries the age: the train (youngest child) has almost no choice, the truck
 * (older child, 5–6) has more forks and more branches. Levels add complexity on top.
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

export const ROUTES: Readonly<Record<VehicleId, Readonly<Record<LevelId, RouteRecipe>>>> = {
  train: {
    1: { forks: 0, branches: 2, roadPieces: 4, hazards: 0 },
    2: { forks: 0, branches: 2, roadPieces: 5, hazards: 0 },
    3: { forks: 1, branches: 2, roadPieces: 3, hazards: 0 },
  },
  truck: {
    1: { forks: 1, branches: 2, roadPieces: 2, hazards: 1 },
    2: { forks: 2, branches: 2, roadPieces: 2, hazards: 2 },
    3: { forks: 2, branches: 3, roadPieces: 2, hazards: 2 },
  },
};
