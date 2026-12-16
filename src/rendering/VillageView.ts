import { Group, Mesh, RingGeometry, type BufferGeometry, type Object3D } from 'three';
import { VILLAGE_MODELS } from '../config/models';
import { PALETTE } from '../config/palette';
import { WORLD } from '../config/world';
import type { VillageDecoration } from '../game/progression/village';
import type { MaterialLibrary } from './materials';
import { faceSailsFront, Spin, Sway } from './microLife';
import type { ModelSource } from './ModelLibrary';
import { waterMaterial } from './water';

const VILLAGE = WORLD.village;
/** The pond: water, a soft bank, lilies, three ducks swimming slow rounds. */
const POND = { radius: 2.6, bank: 0.6, rings: 5, ducks: 3, swim: 0.18, lilies: [[0.9, 0.6], [-1.2, -0.4], [0.2, -1.4]] as const };
const WATER_TOP = 0.03;
/** The boat bobs on the pond: a few centimetres, a slow roll. */
const BOAT = { bob: 0.03, roll: 0.04, period: 3.4 };
/** Flowers stand in their pots at this height. */
const POT_TOP = 0.45;

/**
 * The village around the depot, which grows prettier with each mission completed for the first
 * time (user request): a duck pond, a vegetable garden, a picnic corner, a flour mill, a flower
 * garden, a lookout tower. Each is one composition of pack models on its own spot, with calm
 * micro-animations (ducks swimming, mill sails, a flag in the breeze). It never goes away.
 */
export class VillageView {
  readonly root = new Group();
  private readonly built = new Map<VillageDecoration, Object3D>();
  private readonly geometries: BufferGeometry[] = [];
  private readonly sways: Sway[] = [];
  private readonly spins: Spin[] = [];
  private readonly ducks: Array<{ readonly duck: Object3D; readonly phase: number }> = [];
  private time = 0;
  private boat: Object3D | null = null;

  constructor(
    private readonly models: ModelSource,
    private readonly materials: MaterialLibrary,
  ) {
    // The fountain is always there: it marks the start, the depot's own landmark.
    const spot = VILLAGE.spots.fountain;
    const fountain = this.models.create(VILLAGE_MODELS.fountain);
    fountain.position.set(spot.x, 0, spot.z);
    this.root.add(fountain);
  }

  /** Shows every decoration earned so far (new ones appear, nothing is ever removed). */
  set(decorations: readonly VillageDecoration[]): void {
    for (const decoration of decorations) {
      if (this.built.has(decoration)) continue;
      const spot = VILLAGE.spots[decoration];
      const object = this.build(decoration);
      object.position.set(spot.x, 0, spot.z);
      object.rotation.y = spot.rotation;
      this.built.set(decoration, object);
      this.root.add(object);
    }
  }

  update(dt: number): void {
    this.time += dt;
    if (this.boat) {
      this.boat.position.y = WATER_TOP + BOAT.bob * Math.sin((this.time / BOAT.period) * Math.PI * 2);
      this.boat.rotation.z = BOAT.roll * Math.sin((this.time / BOAT.period) * Math.PI * 2 + 1);
    }
    for (const sway of this.sways) sway.update(this.time);
    for (const spin of this.spins) spin.update(dt);
    for (const { duck, phase } of this.ducks) {
      const angle = this.time * POND.swim + phase;
      const r = POND.radius * 0.55;
      duck.position.set(Math.sin(angle) * r, WATER_TOP, Math.cos(angle) * r);
      duck.rotation.y = angle + Math.PI / 2; // swims along its round
    }
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    this.root.removeFromParent();
  }

  private build(decoration: VillageDecoration): Object3D {
    const group = new Group();
    const add = (spec: (typeof VILLAGE_MODELS)[keyof typeof VILLAGE_MODELS], x: number, z: number, turn = 0): Object3D => {
      const object = this.models.create(spec);
      object.position.set(x, 0, z);
      object.rotation.y = turn;
      group.add(object);
      return object;
    };
    const sway = (object: Object3D, period: number): void => {
      this.sways.push(new Sway(object, WORLD.life.sway.decor.angle, period));
    };
    switch (decoration) {
      case 'pond': {
        // Rings so the water bends with the round world like the ground.
        const bank = new RingGeometry(POND.radius, POND.radius + POND.bank, 32, 1).rotateX(-Math.PI / 2).translate(0, 0.012, 0);
        const water = new RingGeometry(0, POND.radius, 32, POND.rings).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
        this.geometries.push(bank, water);
        group.add(new Mesh(bank, this.materials.get(PALETTE.waterBank)), new Mesh(water, waterMaterial()));
        for (const [x, z] of POND.lilies) add(VILLAGE_MODELS.lily, x, z, x * 2).position.y = WATER_TOP;
        for (let i = 0; i < POND.ducks; i++) this.ducks.push({ duck: add(VILLAGE_MODELS.duck, 0, 0), phase: (i / POND.ducks) * Math.PI * 2 });
        // A little rowing boat floating near the bank, bobbing gently.
        this.boat = add(VILLAGE_MODELS.boat, -1.3, 0.9, 0.7);
        this.boat.position.y = WATER_TOP;
        break;
      }
      case 'garden':
        for (let i = 0; i < 3; i++) sway(add(VILLAGE_MODELS.corn, -1.4, (i - 1) * 0.9, i), 4 + i);
        for (let i = 0; i < 3; i++) add(VILLAGE_MODELS.carrot, 0, (i - 1) * 0.8, i * 1.3);
        for (let i = 0; i < 3; i++) add(VILLAGE_MODELS.flowerA, 1.3, (i - 1) * 0.8, i * 2);
        break;
      case 'picnic':
        add(VILLAGE_MODELS.parasol, 0, 0);
        add(VILLAGE_MODELS.basket, 0.7, 0.5, 0.4);
        sway(add(VILLAGE_MODELS.flag, -1.8, -1.2), 3.6);
        break;
      case 'mill': {
        const mill = this.models.create(VILLAGE_MODELS.mill);
        this.spins.push(...Spin.find(mill));
        group.add(faceSailsFront(mill));
        break;
      }
      case 'flowers': {
        const flowers = [VILLAGE_MODELS.flowerRed, VILLAGE_MODELS.flowerYellow, VILLAGE_MODELS.flowerPurple];
        for (let i = 0; i < 3; i++) {
          add(VILLAGE_MODELS.pot, (i - 1) * 1.2, -1.1);
          add(flowers[i]!, (i - 1) * 1.2, -1.1).position.y = POT_TOP; // a flower in each pot
        }
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          sway(add(flowers[i % 3]!, Math.sin(angle) * 1.8, Math.cos(angle) * 1.8 + 0.6, angle), 3.5 + (i % 4) * 0.6);
        }
        break;
      }
      case 'tower':
        add(VILLAGE_MODELS.tower, 0, 0);
        break;
      case 'orchard':
        // Monsieur Singe's little orchard: fruit trees, a cart and a crate of fruit.
        sway(add(VILLAGE_MODELS.fruitTree, -1.2, -1), 4.2);
        sway(add(VILLAGE_MODELS.fruitTree, 1.1, -1.3, 1), 4.8);
        add(VILLAGE_MODELS.cart, 0.2, 1.2, 0.5);
        add(VILLAGE_MODELS.crate, -1.3, 1.1, 0.3);
        break;
      case 'vegetablePatch':
        // Madame Chenille's vegetable patch: pumpkins in a row, mushrooms and a little fence.
        for (let i = 0; i < 3; i++) add(VILLAGE_MODELS.pumpkin, (i - 1) * 1.1, -0.6, i * 1.7);
        add(VILLAGE_MODELS.mushrooms, -1.2, 0.9, 0.5);
        add(VILLAGE_MODELS.mushrooms, 1.3, 1, 2);
        for (let i = 0; i < 2; i++) add(VILLAGE_MODELS.fence, (i - 0.5) * 1.4, -1.8);
        break;
    }
    return group;
  }
}
