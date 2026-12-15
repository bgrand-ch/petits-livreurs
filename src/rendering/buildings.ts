import { CylinderGeometry, Group, Mesh, MeshLambertMaterial, type BufferGeometry, type CanvasTexture } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { signFace } from '../art/icons';
import type { LevelConfig } from '../config/levels';
import { BUILDING_MODELS, HOUSE_MODELS, SHOP_DISPLAY_MODELS } from '../config/models';
import { PALETTE } from '../config/palette';
import { SHOPS, type ProductId, type ShopId } from '../game/catalog/catalog';
import { curved } from './curvedWorld';
import { iconTexture, signFaceLayers } from './iconTexture';
import type { MaterialLibrary } from './materials';
import type { ModelSource } from './ModelLibrary';
import { createSignBoard, SIGN_BOARD_DEPTH } from './signBoard';
import { createProductMesh } from './products';
import { localBox } from './vehicleParts';

/** A village house of the suburban pack (GDD §4.1). Its front faces local +Z. */
export function createHouse(variant: number, models: ModelSource): Group {
  return models.create(HOUSE_MODELS[variant % HOUSE_MODELS.length]!);
}

/** Depot where the truck is loaded. Front faces local +Z. */
export function createDepot(models: ModelSource): Group {
  return models.create(BUILDING_MODELS.depot);
}

/** Height of the station platform top: the keeper stands on it. */
export const PLATFORM_HEIGHT = 0.35;

/** Low station platform alongside the track, `length` metres long (local X axis), resting on the ground. */
export function createPlatform(length: number, materials: MaterialLibrary): Mesh {
  const geometry = new RoundedBoxGeometry(length, PLATFORM_HEIGHT, 2, 2, 0.1).translate(0, PLATFORM_HEIGHT / 2, 0);
  const platform = new Mesh(geometry, materials.get(PALETTE.platform));
  platform.receiveShadow = true;
  platform.castShadow = true;
  return platform;
}

/** Counter slots in front of the shop, where delivered products appear. */
const COUNTER_SLOTS = [-0.6, 0, 0.6, -0.3, 0.3] as const;
const COUNTER = { x: 1.3, z: 1.3, width: 2.4, height: 0.9, depth: 0.9 };
const DISPLAY = { x: -1.7, z: 1.4 };
const SIGN_RADIUS = 1.1;
/** The round sign stands on a pole beside the shop front, low enough to stay in view on arrival. */
const SIGN_POLE = { height: 3.4, radius: 0.09, side: 0.9 };

/**
 * A shop (GDD §7.3): a village house of the pack with an awning, a display that shows what it
 * sells, a counter where delivered products appear, and the big picture sign (same symbol as
 * the order and the road signs, appendix A1). Front faces local +Z.
 */
export class ShopView {
  readonly root = new Group();
  private readonly counterItems = new Group();
  private readonly signMaterial: MeshLambertMaterial;
  private readonly signTexture: CanvasTexture;
  private readonly counterGeometry = new RoundedBoxGeometry(COUNTER.width, COUNTER.height, COUNTER.depth, 2, 0.12);
  private readonly signGeometries: BufferGeometry[] = [];
  /** The pole rises to the sign's centre, behind it: the sign is held, it never floats. */
  private readonly poleGeometry = new CylinderGeometry(SIGN_POLE.radius, SIGN_POLE.radius, SIGN_POLE.height, 10);
  private deliveredKey = '';

  constructor(
    shop: ShopId,
    signStyle: LevelConfig['signStyle'],
    materials: MaterialLibrary,
    private readonly models: ModelSource,
  ) {
    const house = models.create(BUILDING_MODELS.shopHouse);
    const box = localBox(house);
    const front = box.max.z;
    const awning = models.create(BUILDING_MODELS.awning);
    awning.position.set(0, Math.min(2.6, box.max.y * 0.45), front);
    const display = models.create(SHOP_DISPLAY_MODELS[shop]);
    display.position.set(DISPLAY.x, 0, front + DISPLAY.z);
    const counter = new Mesh(this.counterGeometry, materials.get(PALETTE.wood));
    counter.position.set(COUNTER.x, COUNTER.height / 2, front + COUNTER.z);
    counter.castShadow = true;
    counter.receiveShadow = true;

    this.signTexture = iconTexture(signFaceLayers(signFace(SHOPS[shop].symbol, signStyle), [0.15, 0.15, 0.7, 0.7]), PALETTE.signBoard);
    this.signMaterial = curved(new MeshLambertMaterial({ map: this.signTexture, alphaTest: 0.5 }));
    const sign = createSignBoard('round', SIGN_RADIUS * 2, this.signMaterial, materials, this.signGeometries);
    const signX = box.min.x - SIGN_POLE.side;
    const poleZ = front + 0.55;
    sign.position.set(signX, SIGN_POLE.height, poleZ + SIGN_POLE.radius + SIGN_BOARD_DEPTH / 2);
    const pole = new Mesh(this.poleGeometry, materials.get(PALETTE.signPost));
    pole.position.set(signX, SIGN_POLE.height / 2, poleZ);
    pole.castShadow = true;

    this.counterItems.position.set(COUNTER.x, COUNTER.height, front + COUNTER.z);
    this.root.add(house, awning, display, counter, pole, sign, this.counterItems);
  }

  /** Shows delivered products on the counter (one appears at each counted delivery). */
  setDelivered(products: readonly ProductId[]): void {
    const key = products.join(',');
    if (key === this.deliveredKey) return;
    this.deliveredKey = key;
    this.counterItems.clear();
    products.slice(0, COUNTER_SLOTS.length).forEach((productId, i) => {
      const item = createProductMesh(productId, this.models);
      item.position.set(COUNTER_SLOTS[i]!, 0, i < 3 ? 0.15 : -0.2);
      this.counterItems.add(item);
    });
  }

  dispose(): void {
    this.signMaterial.dispose();
    this.signTexture.dispose();
    this.counterGeometry.dispose();
    for (const geometry of this.signGeometries) geometry.dispose();
    this.poleGeometry.dispose();
  }
}
