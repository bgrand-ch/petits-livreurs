import type { KeeperId, ProductId } from '../game/catalog/catalog';
import type { AnimalSpecies } from '../game/mission/Mission';
import { PALETTE } from './palette';

/**
 * Every 3D model the game loads, in one place (DRY). All come from Kenney's CC0 packs, copied
 * under `assets/models/<pack>/<name>.glb` (see assets/models/CREDITS.md). "Packs first"
 * (user decision 15/12/2026): the game adapts to what the packs offer, not the other way round.
 *
 * A model is scaled at load time so that one of its dimensions matches `size` (metres):
 * `fit: 'height'` for things that stand (trees, characters), `'length'` for vehicles (along +Z),
 * `'largest'` for small objects (products) and buildings (footprint).
 */
export interface ModelSpec {
  readonly model: string;
  readonly size: number;
  readonly fit: 'height' | 'length' | 'largest';
  /** Rocks, stumps and logs do not sway in the breeze. */
  readonly still?: true;
}

const height = (model: string, size: number): ModelSpec => ({ model, size, fit: 'height' });
const length = (model: string, size: number): ModelSpec => ({ model, size, fit: 'length' });
const largest = (model: string, size: number): ModelSpec => ({ model, size, fit: 'largest' });
const still = (spec: ModelSpec): ModelSpec => ({ ...spec, still: true });

/** How many of the largest colour areas the journal colour repaints (truck: cab and bed). */
export const VEHICLE_PAINT_SWATCHES = { truck: 2, train: 1 } as const;

export const VEHICLE_MODELS = {
  /** The flatbed truck shows its cargo (appendix A2). */
  truck: length('car/truck-flat', 2.8),
  locomotive: length('train/train-locomotive-a', 2.5),
  wagon: length('train/train-carriage-flatbed-wood', 2.6),
} as const;

/** Shopkeepers stand a little taller than the roadside animals: they are the stars. */
export const KEEPER_MODELS: Readonly<Record<KeeperId, ModelSpec>> = {
  bear: height('pets/animal-polar', 1.5),
  giraffe: height('pets/animal-giraffe', 1.5),
  rabbit: height('pets/animal-bunny', 1.7),
  fox: height('pets/animal-fox', 1.5),
  bee: height('pets/animal-bee', 1.5),
  panda: height('pets/animal-panda', 1.5),
};

export const ANIMAL_MODELS: Readonly<Record<AnimalSpecies, ModelSpec>> = {
  cat: height('pets/animal-cat', 0.9),
  dog: height('pets/animal-dog', 0.9),
  chick: height('pets/animal-chick', 0.7),
  pig: height('pets/animal-pig', 0.9),
  cow: height('pets/animal-cow', 1.2),
  deer: height('pets/animal-deer', 1.2),
  beaver: height('pets/animal-beaver', 0.8),
  hog: height('pets/animal-hog', 0.9),
  elephant: height('pets/animal-elephant', 1.4),
  monkey: height('pets/animal-monkey', 0.9),
  penguin: height('pets/animal-penguin', 0.8),
};

/** Products: the same model is used on the shelf, on the vehicle and for the UI picture. */
export const PRODUCT_MODELS: Readonly<Record<ProductId, ModelSpec>> = {
  iceCream: largest('food/ice-cream', 0.5),
  popsicle: largest('food/popsicle', 0.5),
  donut: largest('food/donut-sprinkles', 0.5),
  lollipop: largest('food/lollypop', 0.5),
  chocolate: largest('food/chocolate', 0.5),
  bread: largest('food/loaf-baguette', 0.55),
  croissant: largest('food/croissant', 0.5),
  brioche: largest('food/loaf-round', 0.5),
  cake: largest('food/cake', 0.55),
  redFlower: largest('nature/flower_redA', 0.5),
  yellowFlower: largest('nature/flower_yellowA', 0.5),
  purpleFlower: largest('nature/flower_purpleA', 0.5),
  taxi: largest('car/taxi', 0.55),
  policeCar: largest('car/police', 0.55),
  fireTruck: largest('car/firetruck', 0.6),
  tractor: largest('car/tractor', 0.55),
  apple: largest('food/apple', 0.45),
  banana: largest('food/banana', 0.5),
  pear: largest('food/pear', 0.45),
  carrot: largest('food/carrot', 0.5),
  strawberry: largest('food/strawberry', 0.45),
};

/** Trees of every shape (GDD §4.1: a varied, friendly countryside). */
export const TREE_MODELS: readonly ModelSpec[] = [
  height('nature/tree_default', 4.5),
  height('nature/tree_oak', 5),
  height('nature/tree_fat', 4.2),
  height('nature/tree_cone', 4.8),
  height('nature/tree_detailed', 4.6),
  height('nature/tree_simple', 4.2),
  height('nature/tree_small', 3.2),
  height('nature/tree_tall', 5.5),
  height('nature/tree_plateau', 4.4),
  height('nature/tree_pineRoundA', 5),
  height('nature/tree_pineTallA', 6),
  height('nature/tree_default_fall', 4.5),
  height('nature/tree_oak_fall', 5),
  height('forest/tree', 4.5),
  height('forest/tree-high', 5.5),
  height('roads/tree', 4.4),
  height('platformer/tree', 4.2),
  height('suburban/tree-large', 5),
  height('suburban/tree-small', 3.6),
];

/** Small things on the grass: bushes, flowers, rocks, stumps, mushrooms. */
export const DECOR_MODELS: readonly ModelSpec[] = [
  height('nature/plant_bush', 0.8),
  height('nature/plant_bushLarge', 1.2),
  height('nature/plant_bushDetailed', 1),
  height('nature/plant_bushSmall', 0.6),
  height('nature/flower_redB', 0.5),
  height('nature/flower_yellowB', 0.5),
  height('nature/flower_purpleB', 0.5),
  height('nature/flower_redC', 0.45),
  height('nature/flower_yellowC', 0.45),
  height('nature/grass_large', 0.5),
  height('nature/grass_leafsLarge', 0.5),
  still(height('nature/rock_smallA', 0.45)),
  still(height('nature/rock_largeB', 1)),
  still(height('nature/stump_round', 0.5)),
  height('nature/mushroom_redGroup', 0.4),
  still(height('nature/log', 0.45)),
  still(height('forest/stones', 0.6)),
  height('platformer/mushrooms', 0.5),
  height('platformer/flowers-tall', 0.8),
  height('nature/crop_pumpkin', 0.55),
  height('nature/crop_melon', 0.5),
  height('nature/plant_bushTriangle', 0.9),
  height('nature/plant_bushLargeTriangle', 1.3),
  height('nature/mushroom_tan', 0.35),
  still(height('nature/log_stack', 0.7)),
  still(height('nature/rock_largeA', 0.9)),
  still(height('platformer/barrel', 0.8)),
  still(height('platformer/hedge', 1)),
  still(height('suburban/planter', 0.6)),
];

/** Village houses (suburban kit), sized by their footprint. */
export const HOUSE_MODELS: readonly ModelSpec[] = 'abcdefghijklmnopqrstu'
  .split('')
  .map((letter) => largest(`suburban/building-type-${letter}`, 6.5))
  // A little windmill (Hexagon kit) among the houses: its sails turn very slowly (micro-animation).
  .concat([height('hexagon/unit-mill', 6), height('hexagon/unit-mill', 6)]);

/** Building pieces for the depot and the shops. */
export const BUILDING_MODELS = {
  depot: largest('commercial/building-e', 9),
  shopHouse: largest('suburban/building-type-k', 5.5),
  awning: largest('commercial/detail-awning-wide', 3.2),
} as const;

/** What stands in front of each shop: the shop shows what it sells (GDD §7.3). */
export const SHOP_DISPLAY_MODELS = {
  glacier: largest('shop/freezer', 1.8),
  market: largest('shop/display-fruit', 1.6),
  confiserie: largest('shop/shelf-boxes', 1.8),
  bakery: largest('shop/display-bread', 1.8),
  florist: largest('shop/display-flowers', 1.8),
  toyShop: largest('shop/gacha-machine', 1.6),
} as const;

/**
 * Pack material colours replaced by ours, by material name, so every kit shares one countryside
 * (the Nature Kit's turquoise grass becomes the meadow green).
 */
export const MATERIAL_COLOURS: Readonly<Record<string, string>> = {
  grass: PALETTE.packGrass,
  leafsGreen: PALETTE.packLeaves,
  leafsDark: PALETTE.packLeavesDark,
};

/** Every model above, for preloading. */
export function allModelSpecs(): ModelSpec[] {
  return [
    ...Object.values(VEHICLE_MODELS),
    ...Object.values(KEEPER_MODELS),
    ...Object.values(ANIMAL_MODELS),
    ...Object.values(PRODUCT_MODELS),
    ...TREE_MODELS,
    ...DECOR_MODELS,
    ...HOUSE_MODELS,
    ...Object.values(BUILDING_MODELS),
    ...Object.values(SHOP_DISPLAY_MODELS),
  ];
}

/** URL of a model file (served from `assets/`). */
export const modelUrl = (model: string): string => `/models/${model}.glb`;
