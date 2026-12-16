import { assetUrl } from './assets';
import { ANIMAL_MODELS, VEHICLE_PAINT_SWATCHES, KEEPER_MODELS, PRODUCT_MODELS, SHOP_DISPLAY_MODELS, SURPRISE_MODELS, TRAINING_MODEL, VEHICLE_MODELS, type ModelSpec } from './models';
import { PALETTE } from './palette';

/**
 * UI pictures rendered from the pack models by the dev tool `npm run icons` (tools/iconStudio.ts)
 * into assets/icons/<path>.png. One list, read by the tool and by the game (art/icons.ts).
 */
export interface IconRender {
  readonly path: string;
  readonly spec: ModelSpec;
  /** Direction from the model towards the camera. */
  readonly view: readonly [number, number, number];
  /** Index in PALETTE.vehicleColours and colour areas, to paint a vehicle. */
  readonly paint?: { readonly colour: number; readonly swatches: number };
}

const FRONT_ABOVE = [0.9, 1.1, 1.6] as const;
const PORTRAIT = [0.35, 0.25, 1] as const;
const THREE_QUARTER = [1.3, 0.9, 1.2] as const;

export const iconPath = (path: string): string => assetUrl(`icons/${path}.png`);
/** A vector picture from a pack (UI Pack, Input Prompts): sharp at every size. */
export const vectorIconPath = (path: string): string => assetUrl(`icons/${path}.svg`);

export const ICON_RENDERS: readonly IconRender[] = [
  ...Object.entries(PRODUCT_MODELS).map(([id, spec]) => ({ path: `products/${id}`, spec, view: FRONT_ABOVE })),
  ...Object.entries(KEEPER_MODELS).map(([id, spec]) => ({ path: `keepers/${id}`, spec, view: PORTRAIT })),
  ...Object.entries(ANIMAL_MODELS).map(([id, spec]) => ({ path: `animals/${id}`, spec, view: PORTRAIT })),
  { path: 'animals/parrot', spec: SURPRISE_MODELS.parrot, view: PORTRAIT },
  { path: 'animals/fish', spec: SURPRISE_MODELS.fish, view: PORTRAIT },
  { path: 'actions/training', spec: TRAINING_MODEL, view: FRONT_ABOVE },
  ...Object.entries(SHOP_DISPLAY_MODELS).map(([id, spec]) => ({ path: `shops/${id}`, spec, view: FRONT_ABOVE })),
  ...PALETTE.vehicleColours.flatMap((_, colour) => [
    { path: `vehicles/truck-${colour}`, spec: VEHICLE_MODELS.truck, view: THREE_QUARTER, paint: { colour, swatches: VEHICLE_PAINT_SWATCHES.truck } },
    { path: `vehicles/train-${colour}`, spec: VEHICLE_MODELS.locomotive, view: THREE_QUARTER, paint: { colour, swatches: VEHICLE_PAINT_SWATCHES.train } },
  ]),
];
