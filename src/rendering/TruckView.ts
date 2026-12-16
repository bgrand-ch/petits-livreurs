import { Group, type Object3D } from 'three';
import { VEHICLE_MODELS, VEHICLE_PAINT_SWATCHES } from '../config/models';
import type { KeeperId, ProductId } from '../game/catalog/catalog';
import type { Pose } from '../game/driving/pose';
import type { ModelSource } from './ModelLibrary';
import { placeLoosely } from './cargoLayout';
import { createProductMesh } from './products';
import { RoofMascot } from './RoofMascot';
import { findWheels, localBox, roofSpot, wheelRadius } from './vehicleParts';
import type { VehicleMotion, VehicleView } from './VehicleView';

/** Cargo slots on the flat bed, as fractions of the truck's half width and length (faces +Z). */
const CARGO_SLOTS = [
  [-0.4, -0.12],
  [0.4, -0.12],
  [-0.4, -0.5],
  [0.4, -0.5],
  [0, -0.31],
] as const;
/** The bed floor, as a fraction of the truck height (Kenney "truck-flat"). */
const BED_HEIGHT = 0.42;
/** The cab is in the front half of the van: its roof is looked for there. */
const CAB_RANGE = [0, 1] as const;

/**
 * The delivery truck (GDD §8.1): Kenney's flatbed truck, so the cargo is visible on the bed
 * (appendix A2). Read-only view: placed from the game state, never changes it.
 */
export class TruckView implements VehicleView {
  readonly root = new Group();
  /** Rocks a little with the cargo sway and the bumps (set by the world). */
  readonly body: Group;
  private readonly mascot: RoofMascot;
  private readonly wheels: Object3D[];
  private readonly radius: number;
  private readonly cargo = new Group();
  /** Height of the truck bed floor, where the cargo rests between hops. */
  private bedHeight = 0;
  private readonly halfWidth: number;
  private readonly halfLength: number;
  private cargoKey = '';

  constructor(private readonly models: ModelSource) {
    this.body = models.create(VEHICLE_MODELS.truck);
    this.root.add(this.body);
    const box = localBox(this.body);
    this.halfWidth = Math.max(0.5, (box.max.x - box.min.x) / 2);
    this.halfLength = Math.max(1, (box.max.z - box.min.z) / 2);
    const height = Math.max(1, box.max.y);
    this.wheels = findWheels(this.body);
    this.radius = wheelRadius(this.wheels[0], 0.3);
    this.mascot = new RoofMascot(models, roofSpot(this.body, CAB_RANGE), this.body.scale.x);
    this.bedHeight = height * BED_HEIGHT;
    this.cargo.position.y = this.bedHeight;
    this.body.add(this.cargo, this.mascot.root);
  }

  /** Places the truck. `yaw` is the small steering yaw (positive towards the right). */
  sync(pose: Pose, groundHeight: number, distance: number, yaw: number): void {
    this.root.position.set(pose.position.x, groundHeight, pose.position.z);
    // Turning right from +Z means a negative rotation around Y.
    this.root.rotation.y = pose.heading - yaw;
    const wheelAngle = distance / this.radius;
    for (const wheel of this.wheels) wheel.rotation.x = wheelAngle;
  }

  setMotion(motion: VehicleMotion): void {
    this.body.position.y = motion.bounce;
    this.body.rotation.z = motion.roll;
    this.body.rotation.x = motion.pitch;
    this.body.scale.set(1 - motion.squash / 2, 1 + motion.squash, 1 - motion.squash / 2);
    this.cargo.rotation.z = motion.cargoTilt;
    this.cargo.position.y = this.bedHeight + motion.cargoHop;
  }

  setRoofMascot(keeper: KeeperId | null): void {
    this.mascot.set(keeper);
  }

  cheer(): void {
    this.mascot.cheer();
  }

  animate(dt: number): void {
    this.mascot.update(dt);
  }

  dispose(): void {
    this.mascot.dispose();
  }

  setColour(colour: string): void {
    this.models.paint(this.body, colour, VEHICLE_PAINT_SWATCHES.truck);
  }

  /** Shows the loaded products on the bed (visible cargo, appendix A2). */
  setCargo(products: readonly ProductId[]): void {
    const key = products.join(',');
    if (key === this.cargoKey) return;
    this.cargoKey = key;
    this.cargo.clear();
    products.slice(0, CARGO_SLOTS.length).forEach((productId, i) => {
      const item = createProductMesh(productId, this.models);
      const [x, z] = CARGO_SLOTS[i]!;
      placeLoosely(item, i, productId, x, z, this.halfWidth, this.halfLength);
      this.cargo.add(item);
    });
  }

  /** The cargo group (the world tilts it in turns and drops items from it). */
  get cargoRoot(): Group {
    return this.cargo;
  }
}
