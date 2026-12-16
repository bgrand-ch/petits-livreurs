import type { KeeperId, ProductId, ShopId } from '../game/catalog/catalog';
import { assetUrl } from './assets';
import type { AnimalSpecies } from '../game/mission/Mission';
import { PALETTE } from './palette';

/**
 * Every 3D model the game loads, in one place (DRY). All come from Kenney's CC0 packs, copied
 * under `assets/models/<pack>/<name>.glb` (see docs/CREDITS.md). "Packs first"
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

/** The chick on its sponge, beside the car wash. */
export const WASH_CHICK_MODEL = height('pets/animal-chick', 1.1);

/** The training's picture on the carousel (user request: a 3D picture like the keepers): a traffic cone, as on a little driving course. */
export const TRAINING_MODEL = height('cityroads/construction-cone', 1);

/** Shopkeepers stand a little taller than the roadside animals: they are the stars. */
export const KEEPER_MODELS: Readonly<Record<KeeperId, ModelSpec>> = {
  lion: height('pets/animal-lion', 1.5),
  giraffe: height('pets/animal-giraffe', 1.5),
  rabbit: height('pets/animal-bunny', 1.7),
  fox: height('pets/animal-fox', 1.5),
  bee: height('pets/animal-bee', 1.5),
  panda: height('pets/animal-panda', 1.5),
  monkey: height('pets/animal-monkey', 1.5),
  caterpillar: height('pets/animal-caterpillar', 1.3),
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
  penguin: height('pets/animal-penguin', 0.8),
};

/** Products: the same model is used on the shelf, on the vehicle and for the UI picture. */
export const PRODUCT_MODELS: Readonly<Record<ProductId, ModelSpec>> = {
  iceCream: largest('food/ice-cream', 0.5),
  popsicle: largest('food/popsicle', 0.5),
  chocolatePopsicle: largest('food/popsicle-chocolate', 0.5),
  donut: largest('food/donut-sprinkles', 0.5),
  lollipop: largest('food/lollypop', 0.5),
  chocolate: largest('food/chocolate', 0.5),
  cupcake: largest('food/cupcake', 0.45),
  cookie: largest('food/cookie-chocolate', 0.45),
  candyBar: largest('food/candy-bar', 0.5),
  bread: largest('food/loaf-baguette', 0.55),
  croissant: largest('food/croissant', 0.5),
  brioche: largest('food/loaf-round', 0.5),
  cake: largest('food/cake', 0.55),
  muffin: largest('food/muffin', 0.45),
  pie: largest('food/pie', 0.55),
  redFlower: largest('nature/flower_redA', 0.5),
  yellowFlower: largest('nature/flower_yellowA', 0.5),
  purpleFlower: largest('nature/flower_purpleA', 0.5),
  taxi: largest('car/taxi', 0.55),
  policeCar: largest('car/police', 0.55),
  fireTruck: largest('car/firetruck', 0.6),
  tractor: largest('car/tractor', 0.55),
  racer: largest('toycar/vehicle-racer', 0.55),
  monsterTruck: largest('toycar/vehicle-monster-truck', 0.55),
  vintageRacer: largest('toycar/vehicle-vintage-racer', 0.55),
  apple: largest('food/apple', 0.45),
  banana: largest('food/banana', 0.5),
  pear: largest('food/pear', 0.45),
  carrot: largest('food/carrot', 0.5),
  strawberry: largest('food/strawberry', 0.45),
  grapes: largest('food/grapes', 0.5),
  cherries: largest('food/cherries', 0.45),
  orange: largest('food/orange', 0.45),
  pineapple: largest('food/pineapple', 0.55),
  corn: largest('food/corn', 0.5),
  tomato: largest('food/tomato', 0.45),
  pumpkin: largest('food/pumpkin-basic', 0.5),
  mushroom: largest('food/mushroom', 0.45),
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
  height('nature/tree_blocks', 4.4),
  height('nature/tree_thin', 4.8),
  height('nature/tree_pineSmallA', 3.4),
  height('nature/tree_pineDefaultA', 5),
  height('nature/tree_pineTallB', 6),
  height('platformer/tree-pine', 4.8),
  height('platformer/tree-pine-small', 3.4),
  height('nature/tree_blocks_fall', 4.4),
  height('nature/tree_thin_fall', 4.8),
  height('nature/tree_small_fall', 3.2),
  height('nature/tree_detailed_fall', 4.6),
  height('nature/tree_simple_fall', 4.2),
  height('nature/tree_fat_fall', 4.2),
  height('nature/tree_cone_fall', 4.8),
  height('nature/tree_plateau_fall', 4.4),
  height('fantasy/tree-high-round', 5),
  height('fantasy/tree-crooked', 4.2),
  height('survival/tree-autumn', 4.2),
  height('survival/tree-autumn-tall', 5.2),
  height('holiday/tree-snow-a', 4.4),
  height('holiday/tree-snow-b', 5),
  height('holiday/tree-snow-c', 3.8),
  height('holiday/tree-decorated-snow', 4.2),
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
  height('nature/grass_leafsLarge', 0.35),
  still(height('nature/stump_round', 0.5)),
  height('nature/mushroom_redGroup', 0.4),
  still(height('nature/log', 0.45)),
  still(height('forest/stones', 0.6)),
  height('platformer/mushrooms', 0.5),
  height('platformer/flowers-tall', 0.8),
  height('nature/crop_pumpkin', 0.55),
  height('nature/plant_bushTriangle', 0.9),
  height('nature/plant_bushLargeTriangle', 0.8),
  height('nature/mushroom_tan', 0.35),
  still(height('nature/log_stack', 0.7)),
  still(height('platformer/barrel', 0.8)),
  still(height('platformer/hedge', 1)),
  still(height('suburban/planter', 0.6)),
  height('nature/flower_purpleC', 0.45),
  height('nature/grass_leafs', 0.45),
  height('nature/plant_flatShort', 0.5),
  height('nature/mushroom_redTall', 0.5),
  height('nature/mushroom_tanGroup', 0.4),
  still(height('nature/stump_old', 0.6)),
  still(height('nature/stump_roundDetailed', 0.55)),
  still(height('nature/log_large', 0.6)),
  still(height('nature/stone_smallA', 0.4)),
  still(height('nature/stone_smallC', 0.35)),
  still(height('nature/stone_largeA', 0.5)),
  still(height('platformer/crate', 0.7)),
  still(height('fantasy/lantern', 1.8)),
  still(height('survival/bucket', 0.45)),
  still(height('survival/box', 0.6)),
  still(height('survival/signpost', 1.4)),
  still(height('holiday/snowman', 1.2)),
  still(height('holiday/snowman-hat', 1.3)),
  still(height('holiday/snow-pile', 0.35)),
  still(height('holiday/present-a-cube', 0.45)),
  still(height('holiday/present-b-round', 0.32)),
  still(height('holiday/bench', 0.7)),
];

/**
 * The ambiance of a play (user request: randomness in the world): which trees and small things
 * grow along the road. Summer: green trees, flowers, and its own patches (little fields,
 * a tent, water lilies: SUMMER_MODELS). Spring: green trees, flowers and bushes.
 * Autumn: russet trees and pines, pumpkins, mushrooms and logs. Winter: the snowy Holiday Kit.
 */
export type Ambiance = 'summer' | 'spring' | 'autumn' | 'winter';
const isFall = (spec: ModelSpec): boolean => spec.model.includes('_fall') || spec.model.includes('autumn');
/** Winter things (Holiday Kit): only in the winter ambiance. */
const isWinter = (spec: ModelSpec): boolean => spec.model.startsWith('holiday/');
const isPine = (spec: ModelSpec): boolean => /pine|cone|tree-high|tree_tall/.test(spec.model) && !isFall(spec);
const indicesOf = (list: readonly ModelSpec[], keep: (spec: ModelSpec) => boolean): number[] => list.flatMap((spec, i) => (keep(spec) ? [i] : []));
export const AMBIANCES: Readonly<Record<Ambiance, { readonly trees: readonly number[]; readonly decor: readonly number[] }>> = {
  summer: { trees: indicesOf(TREE_MODELS, (spec) => !isFall(spec) && !isWinter(spec)), decor: indicesOf(DECOR_MODELS, (spec) => !isWinter(spec) && !/pumpkin|mushroom|log|stump_old/.test(spec.model)) },
  spring: { trees: indicesOf(TREE_MODELS, (spec) => !isFall(spec) && !isWinter(spec)), decor: indicesOf(DECOR_MODELS, (spec) => /flower|bush|grass|plant/.test(spec.model)) },
  autumn: {
    trees: indicesOf(TREE_MODELS, (spec) => isFall(spec) || isPine(spec)),
    decor: indicesOf(DECOR_MODELS, (spec) => !isWinter(spec) && /pumpkin|mushroom|log|stump|stone|bush|barrel|crate|bucket|box|signpost/.test(spec.model)),
  },
  /** Winter (Holiday Kit): snowy pines, snowmen, snow piles, presents, benches, lanterns. */
  winter: {
    trees: indicesOf(TREE_MODELS, isWinter),
    decor: indicesOf(DECOR_MODELS, (spec) => isWinter(spec) || /stone|lantern|signpost/.test(spec.model)),
  },
};

/** Village houses (suburban kit), sized by their footprint. */
export const HOUSE_MODELS: readonly ModelSpec[] = 'abcdefghijklmnopqrstu'
  .split('')
  .map((letter) => largest(`suburban/building-type-${letter}`, 6.5))
  // A little windmill (Hexagon kit) among the houses: its sails turn very slowly (micro-animation).
  .concat([height('hexagon/unit-mill', 6), height('hexagon/unit-mill', 6)]);

/** Pieces of the village decorations (one per mission completed, see `game/progression/village.ts`). */
export const VILLAGE_MODELS = {
  duck: height('pets/animal-chick', 0.45),
  lily: largest('nature/lily_large', 0.8),
  corn: height('nature/crops_cornStageD', 1.5),
  carrot: height('nature/crop_carrot', 0.5),
  flowerA: height('nature/flower_redA', 0.6),
  parasol: largest('commercial/detail-parasol-b', 2.6),
  flag: height('platformer/flag', 2.2),
  basket: largest('shop/shopping-basket', 0.55),
  mill: height('hexagon/unit-mill', 6.5),
  pot: largest('nature/pot_large', 0.7),
  flowerRed: height('nature/flower_redA', 0.6),
  flowerYellow: height('nature/flower_yellowA', 0.6),
  flowerPurple: height('nature/flower_purpleA', 0.6),
  tower: height('hexagon/unit-tower', 5.5),
  fountain: largest('fantasy/fountain-round', 4.4),
  boat: largest('watercraft/boat-row-small', 1.6),
  fruitTree: height('fantasy/tree-high-round', 3.2),
  cart: largest('fantasy/cart', 1.6),
  crate: largest('platformer/crate', 0.6),
  pumpkin: largest('nature/crop_pumpkin', 0.9),
  mushrooms: largest('nature/mushroom_tanGroup', 0.6),
  fence: largest('nature/fence_simple', 1.4),
} as const;

/** Rocks and pines dressing the little mountain of a tunnel. */
export const MOUNTAIN_MODELS = {
  rockA: largest('nature/rock_largeA', 3.2),
  rockB: largest('nature/rock_largeB', 2.6),
  pine: height('nature/tree_pineTallA', 4.5),
} as const;

/** Landmarks of the start and of the arrival (user request: both clearly their own). */
export const MARKER_MODELS = {
  bannerGreen: height('fantasy/banner-green', 1.4),
  bannerRed: height('fantasy/banner-red', 1.4),
  lantern: height('fantasy/lantern', 1.8),
  bench: height('holiday/bench', 0.7),
} as const;

/** The wooden plank fence that lines both sides of a bridge (Nature Kit). */
export const BRIDGE_RAIL_MODEL = height('nature/fence_planks', 0.6);

/** A lived-in front garden for some houses: a stone path to the door between two planters. */
export const GARDEN_MODELS = {
  path: largest('suburban/path-stones-long', 3),
  planter: largest('suburban/planter', 1.1),
} as const;

/** Building pieces for the depot and the shops. */
export const BUILDING_MODELS = {
  depot: largest('commercial/building-e', 9),
  shopHouse: largest('suburban/building-type-k', 5.5),
  awning: largest('commercial/detail-awning-wide', 3.2),
  /** The wooden table in front of the shop where the delivered goods are laid (user request: a real piece of furniture). */
  counter: largest('fantasy/stall-bench', 2.4),
} as const;

/**
 * Little props that dress each shop (user request: "commerces habillés"). They stand along the
 * sides of the house, never in front of it (user feedback: the keepers and the furniture sank
 * into each other): the front belongs to the display, the counter, the keeper and, at a station,
 * the platform. `side`: right or left of the house; `along`: from the front wall backwards (m,
 * negative = alongside the house); rotation (rad). The renderer keeps them clear of the walls.
 */
export interface ShopProp {
  readonly spec: ModelSpec;
  readonly side: 1 | -1;
  readonly along: number;
  readonly rotation: number;
}
const prop = (spec: ModelSpec, side: 1 | -1, along: number, rotation = 0): ShopProp => ({ spec, side, along, rotation });
export const SHOP_PROPS: Readonly<Record<ShopId, readonly ShopProp[]>> = {
  glacier: [prop(largest('commercial/detail-parasol-a', 2.6), 1, -1.4)],
  market: [prop(largest('fantasy/stall-green', 2.2), 1, -1.5, -Math.PI / 2), prop(largest('fantasy/cart', 1.4), -1, -2.2, 0.5)],
  confiserie: [prop(largest('fantasy/stall-red', 2.2), 1, -1.5, -Math.PI / 2)],
  bakery: [prop(largest('shop/shelf-bags', 1.1), 1, -1, -Math.PI / 2)],
  florist: [prop(largest('suburban/planter', 0.9), 1, -0.8), prop(largest('suburban/planter', 0.9), -1, -2)],
  toyShop: [prop(largest('shop/hand-truck', 1), 1, -1, -0.5)],
  fruitStand: [prop(largest('fantasy/cart', 1.4), 1, -1.4, -0.4), prop(largest('platformer/crate', 0.6), -1, -2, 0.3)],
  greengrocer: [prop(largest('nature/crop_pumpkin', 0.9), 1, -1.2), prop(largest('platformer/crate', 0.6), -1, -2, -0.3)],
};

/** What stands in front of each shop: the shop shows what it sells (GDD §7.3). */
export const SHOP_DISPLAY_MODELS = {
  glacier: largest('shop/freezer', 1.8),
  market: largest('shop/display-fruit', 1.6),
  confiserie: largest('shop/shelf-boxes', 1.8),
  bakery: largest('shop/display-bread', 1.8),
  florist: largest('shop/display-flowers', 1.8),
  toyShop: largest('shop/gacha-machine', 1.6),
  fruitStand: largest('shop/display-fruit', 1.6),
  greengrocer: largest('fantasy/stall-green', 1.9),
} as const;

/**
 * Colours for one model only (a material name shared with other models keeps its own colour there):
 * the mountain's rocks are stone grey, not earth (user feedback: "des cailloux de terre").
 */
export const MODEL_MATERIAL_COLOURS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'nature/rock_largeA': { dirt: PALETTE.mountainRock },
  'nature/rock_largeB': { dirt: PALETTE.mountainRock },
};

/**
 * Swatches of the building packs' colour atlas repainted in ours: their slate grey and charcoal were
 * the only hard colours of the world. `u`, `v`: a point in the middle of the swatch (glTF: v downwards).
 */
export interface AtlasRepaint {
  readonly u: number;
  readonly v: number;
  readonly colour: string;
}
export const BUILDING_REPAINTS: readonly AtlasRepaint[] = [
  { u: 0.094, v: 0.625, colour: PALETTE.buildingTrim },
  { u: 0.219, v: 0.625, colour: PALETTE.buildingRoof },
];
/** The buildings (not the trees, awnings or planters of the same packs). */
export const isBuilding = (model: string): boolean => /^(suburban|commercial)\/building-/.test(model);

/**
 * Pack material colours replaced by ours, by material name, so every kit shares one countryside
 * (the Nature Kit's turquoise grass becomes the meadow green).
 */
export const MATERIAL_COLOURS: Readonly<Record<string, string>> = {
  grass: PALETTE.packGrass,
  leafsGreen: PALETTE.packLeaves,
  leafsDark: PALETTE.packLeavesDark,
};

/** Summer patches: a little wheat or corn field, a flower bed, a camping tent, water lilies. */
export const SUMMER_MODELS = {
  wheat: height('nature/crops_wheatStageB', 0.9),
  corn: height('nature/crops_cornStageD', 1.7),
  flowerRed: height('nature/flower_redA', 0.6),
  flowerYellow: height('nature/flower_yellowA', 0.6),
  flowerPurple: height('nature/flower_purpleA', 0.6),
  tent: largest('forest/tent', 2.4),
  lily: largest('nature/lily_large', 0.9),
  /** The little wooden fence along the road side of a field. */
  fence: largest('nature/fence_simple', 1),
} as const;

/** Road surprises: the parrot on its stump, the fish of the stream, the peekaboo bush. */
export const SURPRISE_MODELS = {
  parrot: height('pets/animal-parrot', 0.9),
  fish: largest('pets/animal-fish', 0.8),
  stump: height('nature/stump_round', 0.5),
  bush: height('nature/plant_bushLarge', 1.4),
} as const;

/** Every model above, for preloading. */
export function allModelSpecs(): ModelSpec[] {
  return [
    ...Object.values(SURPRISE_MODELS),
    ...Object.values(SUMMER_MODELS),
    ...Object.values(GARDEN_MODELS),
    BRIDGE_RAIL_MODEL,
    WASH_CHICK_MODEL,
    ...Object.values(MARKER_MODELS),
    ...Object.values(MOUNTAIN_MODELS),
    ...Object.values(VILLAGE_MODELS),
    ...Object.values(SHOP_PROPS).flatMap((props) => props.map((p) => p.spec)),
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
export const modelUrl = (model: string): string => assetUrl(`models/${model}.glb`);
