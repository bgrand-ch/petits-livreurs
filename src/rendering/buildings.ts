import { CylinderGeometry, Group, Mesh, MeshLambertMaterial, Vector3, type BufferGeometry, type CanvasTexture } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { signFace } from '../art/icons';
import type { LetterProgress } from '../game/progression/learning';
import { BUILDING_MODELS, GARDEN_MODELS, HOUSE_MODELS, SHOP_DISPLAY_MODELS, SHOP_PROPS } from '../config/models';
import { PALETTE } from '../config/palette';
import { SHOPS, type ProductId, type ShopId } from '../game/catalog/catalog';
import { curved } from './curvedWorld';
import { iconTexture, signFaceLayers } from './iconTexture';
import type { MaterialLibrary } from './materials';
import type { ModelSource } from './ModelLibrary';
import { createSignBoard, SIGN_BOARD_DEPTH } from './signBoard';
import { createProductMesh } from './products';
import { faceSailsFront } from './microLife';
import { localBox } from './vehicleParts';

/** Two houses out of three have a lived-in front garden (user request: "maisons habitées"). */
const GARDEN_EVERY = 3;

/**
 * A village house of the suburban pack (GDD §4.1), its front facing local +Z. Most houses look
 * lived in: a stone path from the door towards the road, between two planters (one composition
 * with the house; the generator keeps room around the whole).
 */
export function createHouse(variant: number, models: ModelSource): Group {
  const spec = HOUSE_MODELS[variant % HOUSE_MODELS.length]!;
  // A windmill shows its sails to the road, like a house its front door.
  if (!spec.model.startsWith('suburban/')) return faceSailsFront(models.create(spec)) as Group;
  const house = models.create(spec);
  if (variant % GARDEN_EVERY === 0) return house;
  const front = localBox(house).max.z;
  const path = models.create(GARDEN_MODELS.path);
  // Lay the path from the door towards the road, whichever way the model was made.
  const size = localBox(path).getSize(new Vector3());
  if (size.x > size.z) path.rotation.y = Math.PI / 2;
  const length = Math.max(size.x, size.z);
  path.position.set(0, 0.01, front + length / 2 - 0.2);
  house.add(path);
  for (const side of [-1, 1]) {
    const planter = models.create(GARDEN_MODELS.planter);
    planter.position.set(side * 1.3, 0, front + 0.8);
    house.add(planter);
  }
  return house;
}

/** Depot where the truck is loaded. Front faces local +Z. */
export function createDepot(models: ModelSource): Group {
  return models.create(BUILDING_MODELS.depot);
}

/** Height of the station platform top: the keeper stands on it. */
export const PLATFORM_HEIGHT = 0.35;
/** Depth of the platform, across the track (m). */
export const PLATFORM_WIDTH = 2;

/** Low station platform alongside the track, `length` metres long (local X axis), resting on the ground. */
export function createPlatform(length: number, materials: MaterialLibrary): Mesh {
  const geometry = new RoundedBoxGeometry(length, PLATFORM_HEIGHT, PLATFORM_WIDTH, 2, 0.1).translate(0, PLATFORM_HEIGHT / 2, 0);
  const platform = new Mesh(geometry, materials.get(PALETTE.platform));
  platform.receiveShadow = true;
  platform.castShadow = true;
  return platform;
}

/** Counter slots in front of the shop, where delivered products appear. */
const COUNTER_SLOTS = [-0.6, 0, 0.6, -0.3, 0.3] as const;
/** Where the counter table stands, in front of the shop (its size comes from the model). */
const COUNTER = { x: 1.3, z: 1.3 };
const DISPLAY = { x: -1.7, z: 1.4 };
/**
 * A delivered product flies from the vehicle's bed onto the counter in a soft arc, growing to its
 * size (user feedback: the drop was instant; the same "fly" as loading, the other way). Seconds and
 * metres; shorter than the unload interval, so one flight ends before the next starts.
 */
const LANDING = { duration: 0.6, arc: 0.9, startScale: 0.6 };
/** Room between the house wall and a prop beside it (m). */
const PROP_GAP = 0.3;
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
  /** How far the shop's furniture (counter, display) reaches in front of its centre (local +Z, m). */
  readonly frontReach: number;
  private readonly signMaterial: MeshLambertMaterial;
  private readonly signTexture: CanvasTexture;
  private readonly signGeometries: BufferGeometry[] = [];
  /** The pole rises to the sign's centre, behind it: the sign is held, it never floats. */
  private readonly poleGeometry = new CylinderGeometry(SIGN_POLE.radius, SIGN_POLE.radius, SIGN_POLE.height, 10);
  private delivered: readonly ProductId[] = [];
  /** Products flying onto the counter: their place and how far the flight has gone (s). */
  private readonly landings: Array<{ readonly item: Group; readonly from: Vector3; readonly to: Vector3; time: number }> = [];

  constructor(
    shop: ShopId,
    letters: LetterProgress | null,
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
    // Little props that make each shop look like itself (parasol, baskets, planters…).
    // They stand beside the house walls, never in front (the keeper, the counter, the platform).
    for (const { spec, side, along, rotation } of SHOP_PROPS[shop]) {
      const item = models.create(spec);
      item.rotation.y = rotation;
      const own = localBox(item);
      const reach = side > 0 ? box.max.x + PROP_GAP - own.min.x : box.min.x - PROP_GAP - own.max.x;
      // The left side holds the sign pole: the props stand beyond it.
      item.position.set(side > 0 ? reach : reach - SIGN_POLE.side, 0, front + along);
      this.root.add(item);
    }
    // The pack's bench is long along its Z axis: a quarter turn lays it along the shop front.
    const counter = models.create(BUILDING_MODELS.counter);
    counter.rotation.y = Math.PI / 2;
    counter.position.set(COUNTER.x, 0, front + COUNTER.z);
    const counterTop = localBox(counter).max.y;
    this.frontReach = Math.max(localBox(counter).max.z, localBox(display).max.z);

    this.signTexture = iconTexture(signFaceLayers(signFace(SHOPS[shop].symbol, letters), [0.15, 0.15, 0.7, 0.7]), PALETTE.signBoard);
    this.signMaterial = curved(new MeshLambertMaterial({ map: this.signTexture, alphaTest: 0.5 }));
    const sign = createSignBoard('round', SIGN_RADIUS * 2, this.signMaterial, materials, this.signGeometries);
    const signX = box.min.x - SIGN_POLE.side;
    const poleZ = front + 0.55;
    sign.position.set(signX, SIGN_POLE.height, poleZ + SIGN_POLE.radius + SIGN_BOARD_DEPTH / 2);
    const pole = new Mesh(this.poleGeometry, materials.get(PALETTE.signPost));
    pole.position.set(signX, SIGN_POLE.height / 2, poleZ);
    pole.castShadow = true;

    this.counterItems.position.set(COUNTER.x, counterTop, front + COUNTER.z);
    this.root.add(house, awning, display, counter, pole, sign, this.counterItems);
  }

  /**
   * Shows delivered products on the counter: each newly counted one flies there from `vehicleBed` (the
   * vehicle's bed, in world space); a new mission (a shorter list) simply lays the counter again.
   */
  setDelivered(products: readonly ProductId[], vehicleBed: Vector3): void {
    if (products.length === this.delivered.length && products.every((id, i) => id === this.delivered[i])) return;
    const grows = products.length > this.delivered.length && this.delivered.every((id, i) => id === products[i]);
    const firstNew = grows ? this.delivered.length : 0;
    if (!grows) {
      this.counterItems.clear();
      this.landings.length = 0;
    }
    this.delivered = [...products];
    products.slice(0, COUNTER_SLOTS.length).forEach((productId, i) => {
      if (i < firstNew) return;
      // A holder moves and grows: the model keeps its own size scale.
      const item = new Group();
      item.add(createProductMesh(productId, this.models));
      const to = new Vector3(COUNTER_SLOTS[i]!, 0, i < 3 ? 0.15 : -0.2);
      item.position.copy(to);
      this.counterItems.add(item);
      if (grows) this.landings.push({ item, from: this.counterItems.worldToLocal(vehicleBed.clone()), to, time: 0 });
    });
    this.update(0);
  }

  /** Moves the products landing on the counter. */
  update(dt: number): void {
    for (const landing of this.landings) {
      landing.time = Math.min(LANDING.duration, landing.time + dt);
      const t = landing.time / LANDING.duration;
      const eased = t * t * (3 - 2 * t);
      const { item, from, to } = landing;
      item.position.lerpVectors(from, to, eased);
      item.position.y += LANDING.arc * Math.sin(Math.PI * eased);
      item.scale.setScalar(LANDING.startScale + (1 - LANDING.startScale) * eased);
    }
    for (let i = this.landings.length - 1; i >= 0; i--) if (this.landings[i]!.time >= LANDING.duration) this.landings.splice(i, 1);
  }

  dispose(): void {
    this.signMaterial.dispose();
    this.signTexture.dispose();
    for (const geometry of this.signGeometries) geometry.dispose();
    this.poleGeometry.dispose();
  }
}
